<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use Psr\Clock\ClockInterface;

final readonly class ResolveInterviewReschedule
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $interviewId, string $requestId, int $employerId, bool $accepted): Interview
    {
        $updated = $this->interviews->update($interviewId, function (Interview $interview) use ($requestId, $employerId, $accepted): Interview {
            if (! $interview->belongsToEmployer($employerId)) {
                throw new InterviewAccessDenied;
            }

            return $interview->resolveReschedule($requestId, $accepted, $this->clock->now());
        }) ?? throw new InterviewNotFound;

        if ($accepted) {
            $this->notifier->notifyCandidateOfSchedule($updated, true);
        } else {
            $this->notifier->notifyCandidateOfRejectedReschedule($updated);
        }

        return $updated;
    }
}
