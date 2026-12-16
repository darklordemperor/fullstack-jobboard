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
        if (! $owner || ! config('cache.invitation_statistics') || config('cache.default') !== 'redis' || DB::getDriverName() !== 'mysql' || DB::transactionLevel() !== 1) {
            return $this->aggregate($base);
        }
        $versions = DB::table('invitation_versions')->whereIn('owner_id', [0, $owner])->orderBy('owner_id')->orderBy('part')->pluck('revision', 'part')->all();
        if (! isset($versions[0])) {
            return $this->aggregate($base);
        }
        $key = 'invite:v2:'.$owner.':'.hash('sha256', json_encode($versions, JSON_THROW_ON_ERROR));
        try {
            $cached = Cache::get($key);
            if ($cached && $cached['until'] > now('UTC')->timestamp) {
                return collect($cached['groups'])->map(fn ($row) => (object) $row);
            }
        } catch (\Throwable $error) {
            report($error);

            return $this->aggregate($base);
        }
        $groups = $this->aggregate($base);
        try {
            Cache::put($key, ['groups' => $groups->map(fn ($row) => (array) $row)->all(), 'until' => $this->validUntil($groups)], 300);
        } catch (\Throwable $error) {
            report($error);
        }

        return $groups;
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
        return DB::query()->fromSub($base, 'invites')->selectRaw('status, count(*) as total, count(application) as applied, min(expires_at) as membership_end, min(invited_at) as first_sent, min(application_deadline) as first_deadline')->groupBy('status')->get();
    }
}
