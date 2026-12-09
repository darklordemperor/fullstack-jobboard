<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use Illuminate\Support\Facades\DB;

final class EloquentOnboardingChecklist implements OnboardingChecklist
{
    private const array DEFAULT_TASKS = [
        ['title' => 'Send first-day arrangements', 'responsible' => 'employer', 'daysAfterAcceptance' => 2],
        ['title' => 'Confirm first-day arrangements', 'responsible' => 'jobseeker', 'daysAfterAcceptance' => 3],
    ];

    public function template(int $employer): array
    {
        $stored = DB::table('onboarding_templates')->where('employer_id', $employer)->value('tasks');

        return $stored === null ? self::DEFAULT_TASKS : json_decode($stored, true, flags: JSON_THROW_ON_ERROR);
    }

    public function saveTemplate(int $employer, array $tasks): void
    {
        DB::table('onboarding_templates')->upsert([
            ['employer_id' => $employer, 'tasks' => json_encode($tasks, JSON_THROW_ON_ERROR)],
        ], ['employer_id'], ['tasks']);
    }

    public function initialize(int $application, string $offer, int $employer, \DateTimeImmutable $accepted): void
    {
        $rows = [];
        $localAcceptance = $accepted->setTimezone(new \DateTimeZone('Asia/Bangkok'));
        foreach ($this->template($employer) as $position => $task) {
            $rows[] = [
                'job_application_id' => $application,
                'offer_key' => $offer,
                'position' => $position,
                'responsible' => $task['responsible'],
                'title' => $task['title'],
                'due_on' => $localAcceptance->modify(sprintf('+%d days', $task['daysAfterAcceptance']))->format('Y-m-d'),
            ];
        }
        DB::table('onboarding_tasks')->insert($rows);
    }

    public function items(int $application, string $offer): array
    {
        return DB::table('onboarding_tasks')->where('job_application_id', $application)->where('offer_key', $offer)->orderBy('position')->orderBy('id')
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
