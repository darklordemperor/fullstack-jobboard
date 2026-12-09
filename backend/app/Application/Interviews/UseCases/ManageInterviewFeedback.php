<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\Repositories\InterviewFeedbackRepository;
use App\Domain\Interviews\Repositories\InterviewRepository;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ManageInterviewFeedback
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewFeedbackRepository $feedback,
        private ClockInterface $clock,
    ) {}

    public function page(int $interviewId, int $employerId, int $actorId, int $page): array
    {
        $this->checkInterview($interviewId, $employerId, lock: false);

        return $this->feedback->page($interviewId, $actorId, $page);
    }

    public function add(int $interviewId, int $employerId, int $actorId, string $name, int $score, string $body): array
    {
        $this->checkInterview($interviewId, $employerId, lock: true);

        return $this->feedback->add($interviewId, $actorId, $name, $score, $body, $this->clock->now());
    }

    private function checkInterview(int $interviewId, int $employerId, bool $lock): void
    {
        $interview = $this->interviews->find($interviewId, $lock);
        if ($interview === null || ! $interview->belongsToEmployer($employerId)) {
            throw new InterviewNotFound;
        }
        if ($interview->status !== InterviewStatus::Completed) {
            throw new DomainException('Complete the interview before recording feedback.');
        }
    }
}
