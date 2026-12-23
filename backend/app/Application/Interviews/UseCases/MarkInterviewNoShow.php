<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use Psr\Clock\ClockInterface;

final readonly class MarkInterviewNoShow
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $interviewId, int $employerId): Interview
    {
        $changed = false;
        $updated = $this->interviews->update($interviewId, function (Interview $interview) use ($employerId, &$changed): Interview {
            if (! $interview->belongsToEmployer($employerId)) {
                throw new InterviewAccessDenied;
            }

            $outcome = $interview->markNoShow($this->clock->now());
            $changed = $outcome !== $interview;

            return $outcome;
        }) ?? throw new InterviewNotFound;

        if ($changed) {
            $this->notifier->notifyCandidateOfNoShow($updated);
        }

        return $updated;
    }
}
