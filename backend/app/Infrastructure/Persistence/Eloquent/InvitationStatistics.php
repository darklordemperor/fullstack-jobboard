<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

final class InvitationStatistics
{
    public function totals(Builder $base, ?int $owner): Collection
    {
        if (! $owner || ! config('cache.invitation_statistics') || config('cache.default') !== 'redis' || ! in_array(DB::getDriverName(), ['mysql', 'pgsql'], true) || DB::transactionLevel() !== 1) {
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
            $cached = Cache::many(array_values($keys));
        } catch (\Throwable $error) {
            report($error);

            return $this->aggregate($base);
        }
        $now = now('UTC')->timestamp;
        $missing = [];
        $parts = [];
        foreach ($keys as $part => $key) {
            if (($cached[$key]['until'] ?? 0) > $now) {
                $parts[$part] = $cached[$key]['groups'];
            } else {
                $missing[$part] = $key;
            }
        }
        if ($missing) {
            $parts += $this->refresh($base, $missing, empty($parts));
        }

        return $this->combine($parts);
    }

    // Match the partition expression in database/invitation-versions.sql.
    private function refresh(Builder $base, array $missing, bool $all): array
    {
        $source = clone $base;
        if (! $all) {
            $source->where(function (Builder $query) use ($missing) {
                foreach (array_keys($missing) as $part) {
                    $query->orWhereBetween('m.id', [($part - 1) * 10000, $part * 10000 - 1]);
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
            Cache::putMany($updates, 300);
        } catch (\Throwable $error) {
            report($error);
        }

        return $parts;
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
        $end = now('UTC')->timestamp + 300;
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
