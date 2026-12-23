<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\JobApplications\Contracts\ApplicationInterviews;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\Enums\RescheduleProposalStatus;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Enums\JobApplicationNextAction;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use Closure;
use DateTimeImmutable;

final readonly class CoordinateApplicationInterviews implements ApplicationInterviews
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
    ) {}

    public function cancelActive(int $applicationId, JobApplicationStatus $status, DateTimeImmutable $at): Closure
    {
        $cancelled = $this->interviews->cancelActiveForApplication($applicationId, $at);

        return function () use ($cancelled, $status): void {
            foreach ($cancelled as $interview) {
                $this->notifier->notifyBothOfApplicationCancellation($interview, $status);
            }
        };
    }

    public function nextAction(int $applicationId, DateTimeImmutable $now): ?array
    {
        $ended = null;
        $upcoming = null;
        $unconfirmed = null;
        foreach ($this->interviews->activeForApplication($applicationId) as $interview) {
            if ($interview->rescheduleProposal?->status === RescheduleProposalStatus::Pending) {
                return [JobApplicationNextAction::ReviewReschedule, $interview->rescheduleProposal->scheduledAt];
            }
            if ($interview->canRecordOutcome($now)) {
                $ended ??= [JobApplicationNextAction::RecordInterviewOutcome, $interview->endsAt()];
            } elseif ($interview->status === InterviewStatus::Confirmed) {
                $upcoming ??= [JobApplicationNextAction::AttendInterview, $interview->scheduledAt];
            } elseif ($interview->canCandidateRespond($now)) {
                $upcoming ??= [JobApplicationNextAction::ConfirmInterview, $interview->scheduledAt];
            } else {
                $unconfirmed ??= [JobApplicationNextAction::ReviewUnconfirmedInterview, $interview->scheduledAt];
            }
        }

        return $ended ?? $upcoming ?? $unconfirmed;
    }
}
