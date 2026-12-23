<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Contracts\CandidateAccountClosure;
use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use Carbon\CarbonImmutable;
use DateTimeImmutable;
use Illuminate\Support\Facades\DB;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class MaintenanceOperations
{
    public function __construct(
        private OnboardingChecklist $onboarding,
        private CandidateAccountClosure $closure,
        private ResumeStorage $storage,
        private ClockInterface $clock,
    ) {}

    public function run(MonitoredScheduledTask $task, DateTimeImmutable $now, ?int $only = null): array
    {
        $processed = $failed = 0;
        foreach ($only === null ? $this->pending($task, $now) : [$only] as $item) {
            $failure = DB::table('maintenance_failures')->where('command', $task->value)->where('item_id', $item);
            try {
                $processed += match ($task) {
                    MonitoredScheduledTask::OnboardingReminders => $this->onboarding->sendReminders($now, $item),
                    MonitoredScheduledTask::ResumePurge => $this->closure->purgeResumes($this->storage, $item),
                };
                $failure->delete();
            } catch (Throwable $error) {
                report($error);
                DB::table('maintenance_failures')->upsert([
                    ['command' => $task->value, 'item_id' => $item, 'failed_at' => $now],
                ], ['command', 'item_id'], ['failed_at']);
                $failed++;
            }
        }

        return ['processed' => $processed, 'failed' => $failed];
    }

    public function retry(int $id): ?array
    {
        $item = DB::table('maintenance_failures')->find($id);

        return $item === null ? null : $this->run(MonitoredScheduledTask::from($item->command), $this->clock->now(), (int) $item->item_id);
    }

    public function snapshot(): array
    {
        $now = $this->clock->now();

        return [
            'pendingReminders' => iterator_count($this->pending(MonitoredScheduledTask::OnboardingReminders, $now)),
            'pendingPurges' => DB::table('candidate_resume_purges')->count(),
            'failures' => DB::table('maintenance_failures')->orderByDesc('failed_at')->limit(25)
                ->get()->map(fn ($failure) => [
                    'id' => (int) $failure->id,
                    'command' => $failure->command,
                    'itemId' => (int) $failure->item_id,
                    'failedAt' => CarbonImmutable::parse($failure->failed_at, 'UTC')->toIso8601String(),
                ])->all(),
        ];
    }

    private function pending(MonitoredScheduledTask $task, DateTimeImmutable $now): iterable
    {
        return match ($task) {
            MonitoredScheduledTask::OnboardingReminders => $this->onboarding->pendingReminderIds($now),
            MonitoredScheduledTask::ResumePurge => $this->closure->pendingResumePurgeIds(),
        };
    }
}
