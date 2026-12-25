<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\JobListing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Counts activity as totals per day. Jobseekers who turned off view history are left out. */
final class ActivityCounters
{
    public const string TIME_ZONE = 'Asia/Bangkok';

    public function accountUsed(User $user): void
    {
        $today = self::today();
        if ($user->last_active_on === $today || ! in_array($user->role, ['employer', 'jobseeker'], true)) {
            return;
        }
        // The database decides, because this request may have closed the account or turned history off.
        $first = DB::table('users')->where('id', $user->id)->whereNull('closed_at')->where('role', $user->role)
            ->when($user->role === 'jobseeker', fn (Builder $query) => $query->where('track_recent', true))
            ->where(fn (Builder $query) => $query->whereNull('last_active_on')->orWhere('last_active_on', '<', $today))
            ->update(['last_active_on' => $today]);
        if ($first === 1) {
            DB::table('activity_totals')->upsert(
                [['day' => $today, 'role' => $user->role, 'active_accounts' => 1]], ['day', 'role'],
                ['active_accounts' => DB::raw('activity_totals.active_accounts + 1')],
            );
        }
    }

    public function jobViewed(int $listing): void
    {
        DB::table('job_view_totals')->upsert(
            [['job_listing_id' => $listing, 'day' => self::today(), 'views' => 1]], ['job_listing_id', 'day'],
            ['views' => DB::raw('job_view_totals.views + 1')],
        );
    }

    /** Returns false when the job is not open to visitors. */
    public function guestViewed(int $listing): bool
    {
        if (! JobListing::query()->acceptingApplications()->whereKey($listing)->exists()) {
            return false;
        }
        $this->jobViewed($listing);

        return true;
    }

    public static function today(): string
    {
        return CarbonImmutable::now(self::TIME_ZONE)->toDateString();
    }
}
