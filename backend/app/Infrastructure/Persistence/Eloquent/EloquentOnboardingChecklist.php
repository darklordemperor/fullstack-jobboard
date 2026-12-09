<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use Illuminate\Support\Facades\DB;

final class EloquentOnboardingChecklist implements OnboardingChecklist
{
    public function initialize(int $application, string $offer, \DateTimeImmutable $accepted): void
    {
        $rows = [];
        foreach (['employer' => 'Send first-day arrangements', 'jobseeker' => 'Confirm first-day arrangements'] as $role => $title) {
            $rows[] = ['job_application_id' => $application, 'offer_key' => $offer, 'responsible' => $role, 'title' => $title,
                'due_on' => $accepted->setTimezone(new \DateTimeZone('Asia/Bangkok'))->modify($role === 'employer' ? '+2 days' : '+3 days')->format('Y-m-d')];
        }
        DB::table('onboarding_tasks')->upsert($rows, ['offer_key', 'responsible'], ['offer_key']);
    }

    public function items(int $application, string $offer): array
    {
        return DB::table('onboarding_tasks')->where('job_application_id', $application)->where('offer_key', $offer)->orderBy('id')
            ->get(['id', 'responsible', 'title', 'due_on as dueOn', 'completed_at as completedAt'])->all();
    }

    public function complete(int $application, string $offer, int $task, string $role): bool
    {
        $query = DB::table('onboarding_tasks')->where('job_application_id', $application)->where('offer_key', $offer)->where('id', $task)->where('responsible', $role);
        if (! $query->exists()) {
            return false;
        }
        $query->whereNull('completed_at')->update(['completed_at' => now('UTC')]);

        return true;
    }
}
