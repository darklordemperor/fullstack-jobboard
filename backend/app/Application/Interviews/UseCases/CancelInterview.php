<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use Psr\Clock\ClockInterface;

final readonly class CancelInterview
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $interviewId, int $employerId): Interview
    {
        $updated = $this->interviews->update($interviewId, function (Interview $interview) use ($employerId): Interview {
            if (! $interview->belongsToEmployer($employerId)) {
                throw new InterviewAccessDenied;
            }

            return $interview->cancel($this->clock->now());
        }) ?? throw new InterviewNotFound;
        $this->notifier->notifyCandidateOfCancellation($updated);

        return $updated;
    }
}
