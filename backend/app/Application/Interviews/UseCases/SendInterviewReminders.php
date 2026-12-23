<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class SendInterviewReminders
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    /** @return array{sent: int, failed: int} */
    public function execute(callable $onFailure): array
    {
        $at = $this->clock->now();
        $after = 0;
        $sent = 0;
        $failed = 0;
        while (($ids = $this->interviews->dueReminderIds($at, $at->modify('+1 hour'), $after)) !== []) {
            foreach ($ids as $id) {
                try {
                    $sent += (int) $this->interviews->sendReminderOnce($id, $this->sendIfCurrent(...));
                } catch (Throwable $error) {
                    $failed++;
                    $onFailure($error);
                }
                $after = $id;
            }
        }

        return ['sent' => $sent, 'failed' => $failed];
    }

    private function sendIfCurrent(Interview $interview): ?DateTimeImmutable
    {
        $at = $this->clock->now();
        if (! $interview->status->isActive() || $interview->scheduledAt <= $at || $interview->scheduledAt > $at->modify('+1 hour')) {
            return null;
        }

        $this->notifier->notifyBothOfReminder($interview);

        return $at;
    }
}
