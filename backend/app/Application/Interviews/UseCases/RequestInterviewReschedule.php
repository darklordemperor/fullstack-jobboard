<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\Interviews\ValueObjects\RescheduleProposal;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;

final readonly class RequestInterviewReschedule
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $interviewId, int $candidateId, DateTimeImmutable $scheduledAt, string $timezone, ?string $reason): Interview
    {
        $updated = $this->interviews->update($interviewId, function (Interview $interview) use ($candidateId, $scheduledAt, $timezone, $reason): Interview {
            if (! $interview->belongsToCandidate($candidateId)) {
                throw new InterviewAccessDenied;
            }

            return $interview->requestReschedule(new RescheduleProposal(
                id: bin2hex(random_bytes(16)),
                scheduledAt: $scheduledAt,
                timezone: $timezone,
                reason: $reason,
                requestedAt: $this->clock->now(),
            ));
        }) ?? throw new InterviewNotFound;

        $this->notifier->notifyEmployerOfRescheduleRequest($updated);

        return $updated;
    }
}
