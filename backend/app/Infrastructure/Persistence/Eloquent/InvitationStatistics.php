<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

final class InvitationStatistics
{
    /** Writes change a range's version key, so this only limits how long an unused entry stays. */
    private const int REUSE_SECONDS = 3600;

    /** Larger rebuilds run in batches of this many ranges, and each batch is saved as it finishes. */
    private const int RANGES_PER_QUERY = 10;

    private const int REBUILD_WAIT_SECONDS = 20;

    public function enabled(): bool
    {
        return config('cache.invitation_statistics') && config('cache.default') === 'redis' && in_array(DB::getDriverName(), ['mysql', 'pgsql'], true);
    }

    /** @return list<int> Workspaces whose totals need more than one batch to rebuild. */
    public function largeWorkspaces(): array
    {
        return DB::table('invitation_versions')->where('owner_id', '>', 0)->groupBy('owner_id')
            ->havingRaw('count(*) > ?', [self::RANGES_PER_QUERY])->pluck('owner_id')->map(intval(...))->all();
    }

    public function totals(Builder $base, ?int $owner): Collection
    {
        if (! $owner || ! $this->enabled() || DB::transactionLevel() !== 1) {
            return $this->aggregate($base);
        }
        $versions = DB::table('invitation_versions')->whereIn('owner_id', [0, $owner])->orderBy('owner_id')->orderBy('part')->pluck('revision', 'part')->all();

        return $this->versioned($base, $owner, $versions);
    }

    /** @param array<int,string> $versions Revisions from the same transaction as the page. */
    public function versioned(Builder $base, int $owner, array $versions): Collection
    {
        if (! isset($versions[0])) {
            return $this->aggregate($base);
        }
        $generation = $versions[0];
        unset($versions[0]);
        if (! $versions) {
            return $this->aggregate($base);
        }
        $keys = [];
        foreach ($versions as $part => $revision) {
            $keys[$part] = "invite:v3:$owner:$generation:$part:$revision";
        }
        try {
            $parts = $this->cached($keys);
        } catch (\Throwable $error) {
            report($error);

            return $this->aggregate($base);
        }
        $missing = array_diff_key($keys, $parts);
        if (count($missing) > self::RANGES_PER_QUERY) {
            $parts += $this->rebuild($base, $owner, $missing);
        } elseif ($missing) {
            $parts += $this->refresh($base, $missing, empty($parts));
        }

        return $this->combine($parts);
    }

    /**
     * @param  array<int, string>  $keys
     * @return array<int, list<array<string, mixed>>>
     */
    private function cached(array $keys): array
    {
        $entries = Cache::many(array_values($keys));
        $now = now('UTC')->timestamp;
        $parts = [];
        foreach ($keys as $part => $key) {
            if (($entries[$key]['until'] ?? 0) > $now) {
                $parts[$part] = $entries[$key]['groups'];
            }
        }

        return $parts;
    }

    /** Only one request rebuilds a large workspace. Others wait and reuse the batches it saved. */
    private function rebuild(Builder $base, int $owner, array $missing): array
    {
        $lock = Cache::lock("invite:rebuild:$owner", 120);
        $parts = [];
        try {
            $lock->block(self::REBUILD_WAIT_SECONDS);
            $parts = $this->cached($missing);
        } catch (LockTimeoutException) {
            $parts = $this->cached($missing);
        } catch (\Throwable $error) {
            report($error);
        }
        try {
            foreach (array_chunk(array_diff_key($missing, $parts), self::RANGES_PER_QUERY, true) as $batch) {
                $parts += $this->refresh($base, $batch, false);
            }
        } finally {
            rescue(fn () => $lock->release());
        }

        return $parts;
    }

    // Match the partition expression in database/invitation-versions.sql.
    private function refresh(Builder $base, array $missing, bool $all): array
    {
        $source = clone $base;
        if (! $all) {
            $source->where(function (Builder $query) use ($missing) {
                foreach ($this->spans(array_keys($missing)) as [$first, $last]) {
                    $query->orWhereBetween('m.id', [($first - 1) * 10000, $last * 10000 - 1]);
                }
            });
        }
        $records = $this->query($source)->selectRaw('1 + FLOOR(member / 10000) as part')->groupBy('part')->get()->groupBy('part');
        $updates = [];
        $parts = [];
        foreach ($missing as $part => $key) {
            $groups = $records->get($part, collect());
            $parts[$part] = $groups->map(fn ($row) => (array) $row)->all();
            $updates[$key] = ['groups' => $parts[$part], 'until' => $this->validUntil($groups)];
        }
        try {
            Cache::putMany($updates, self::REUSE_SECONDS);
        } catch (\Throwable $error) {
            report($error);
        }

        return $parts;
    }

    /**
     * Join neighbouring ranges so the database scans one span.
     *
     * @param  list<int>  $parts
     * @return list<array{int, int}>
     */
    private function spans(array $parts): array
    {
        sort($parts);
        $spans = [];
        foreach ($parts as $part) {
            $current = array_key_last($spans);
            if ($current !== null && $spans[$current][1] === $part - 1) {
                $spans[$current][1] = $part;
            } else {
                $spans[] = [$part, $part];
            }
        }

        return $spans;
    }

    private function combine(array $parts): Collection
    {
        return collect($parts)->collapse()->groupBy('status')->map(fn (Collection $rows, string $status) => (object) [
            'status' => $status, 'total' => $rows->sum('total'), 'applied' => $rows->sum('applied'),
            'membership_end' => $rows->min('membership_end'), 'first_sent' => $rows->min('first_sent'), 'first_deadline' => $rows->min('first_deadline'),
        ])->values();
    }

    private function validUntil(Collection $groups): int
    {
        $end = now('UTC')->timestamp + self::REUSE_SECONDS;
        foreach ($groups as $row) {
            $end = min($end, CarbonImmutable::parse($row->membership_end, 'UTC')->timestamp);
            if ($row->status === 'pending') {
                $end = min($end, CarbonImmutable::parse($row->first_sent, 'UTC')->addDays(14)->timestamp);
                if ($row->first_deadline) {
                    $end = min($end, CarbonImmutable::parse($row->first_deadline, 'Asia/Bangkok')->addDay()->timestamp);
                }
            }
        }

        return $end;
    }

    private function aggregate(Builder $base): Collection
    {
        return $this->query($base)->get();
    }

    private function query(Builder $base): Builder
    {
        return DB::query()->fromSub($base, 'invites')->selectRaw('status, count(*) as total, count(application) as applied, min(expires_at) as membership_end, min(invited_at) as first_sent, min(application_deadline) as first_deadline')->groupBy('status');
    }
}
