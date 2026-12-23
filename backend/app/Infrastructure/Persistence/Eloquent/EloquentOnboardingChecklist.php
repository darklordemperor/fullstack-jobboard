<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Models\User;
use App\Notifications\OnboardingTaskReminder;
use Illuminate\Database\Query\Builder;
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

    public function pendingReminderIds(\DateTimeImmutable $now): iterable
    {
        foreach ($this->dueReminders($now)->select('onboarding_tasks.id')->lazyById(100, 'onboarding_tasks.id', 'id') as $task) {
            yield (int) $task->id;
        }
    }

    public function sendReminders(\DateTimeImmutable $now, ?int $only = null): int
    {
        $stamp = $now->setTimezone(new \DateTimeZone('UTC'));
        $pending = DB::table('onboarding_tasks')->whereNull('reminded_at')->whereNull('completed_at');
        $tasks = $this->dueReminders($now)->when($only !== null, fn ($query) => $query->where('onboarding_tasks.id', $only))
            ->select('onboarding_tasks.id', 'onboarding_tasks.title', 'onboarding_tasks.responsible', 'onboarding_tasks.due_on', 'a.id as application', 'a.applicant_id', 'j.employer_id');

        $sent = 0;
        foreach ($tasks->lazyById(100, 'onboarding_tasks.id', 'id') as $task) {
            $sent += (int) DB::transaction(function () use ($pending, $stamp, $task): bool {
                if ((clone $pending)->where('id', $task->id)->update(['reminded_at' => $stamp]) !== 1) {
                    return false;
                }
                $recipient = User::query()->findOrFail($task->responsible === 'employer' ? $task->employer_id : $task->applicant_id);
                $recipient->notifyNow(new OnboardingTaskReminder($task->application, $task->responsible, $task->title, $task->due_on));

                return true;
            }, 3);
        }

        return $sent;
    }

    private function dueReminders(\DateTimeImmutable $now): Builder
    {
        $cutoff = $now->setTimezone(new \DateTimeZone('Asia/Bangkok'))->modify('+1 day')->format('Y-m-d');

        return DB::table('onboarding_tasks')->whereNull('reminded_at')->whereNull('completed_at')
            ->join('job_applications as a', 'a.id', '=', 'onboarding_tasks.job_application_id')
            ->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->where('a.status', 'hired')->where('onboarding_tasks.due_on', '<=', $cutoff);
    }
}
