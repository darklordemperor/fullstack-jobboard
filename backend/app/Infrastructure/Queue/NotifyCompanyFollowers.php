<?php

namespace App\Infrastructure\Queue;

use App\Models\JobListing;
use App\Models\User;
use App\Notifications\FollowedCompanyJob;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

final class NotifyCompanyFollowers implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(private readonly int $listing) {}

    public function handle(): void
    {
        $listing = JobListing::query()->acceptingApplications()->find($this->listing, ['id', 'employer_id', 'title']);
        $company = $listing === null ? null : DB::table('company_profiles')->where('employer_id', $listing->employer_id)->value('name');
        if ($company === null) {
            return;
        }
        $notice = new FollowedCompanyJob((int) $listing->employer_id, $company, $listing->id, $listing->title);
        // One message per company and day, so publishing many jobs at once does not flood anybody.
        $event = "company:{$listing->employer_id}:".now('Asia/Bangkok')->toDateString();
        $followers = User::query()->join('company_follows', 'company_follows.user_id', '=', 'users.id')
            ->where('company_follows.employer_id', $listing->employer_id)->whereNull('users.suspended_at')->select('users.*');
        foreach ($followers->lazyById(200, 'users.id', 'id') as $follower) {
            // A second run after a failure reaches only the people who are still missing.
            DB::transaction(static function () use ($follower, $event, $notice): void {
                if (DB::table('deadline_deliveries')->insertOrIgnore(['user_id' => $follower->id, 'event' => $event, 'created_at' => now()]) === 1) {
                    $follower->notify(clone $notice);
                }
            });
        }
    }
}
