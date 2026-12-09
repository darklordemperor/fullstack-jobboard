<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use Psr\Clock\ClockInterface;

final readonly class DeclineInterview
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $interviewId, int $candidateId): Interview
    {
        $updated = $this->interviews->update($interviewId, function (Interview $interview) use ($candidateId): Interview {
            if (! $interview->belongsToCandidate($candidateId)) {
                throw new InterviewAccessDenied;
            }

            return $interview->decline($this->clock->now());
        }) ?? throw new InterviewNotFound;

        $this->notifier->notifyEmployerOfDecline($updated);

        return $updated;
    }
}
