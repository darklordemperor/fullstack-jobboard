<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\Enums\RescheduleProposalStatus;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Enums\JobApplicationNextAction;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Enums\JobOfferStatus;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Domain\JobApplications\ValueObjects\JobApplicationTimelinePage;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;

final readonly class GetJobApplicationDetail
{
    public function __construct(
        private JobApplicationRepository $applications,
        private InterviewRepository $interviews,
        private JobApplicationTimeline $timeline,
        private ClockInterface $clock,
    ) {}

    /** @return array{application: JobApplication, action: JobApplicationNextAction, relatedAt: ?DateTimeImmutable, timeline: JobApplicationTimelinePage} */
    public function execute(int $applicationId, int $viewerId, UserRole $role, int $page, ?string $group = null): array
    {
        $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
        if (! $application->canBeViewedBy($viewerId, $role)) {
            throw new JobApplicationAccessDenied;
        }

        $now = $this->clock->now();
        [$action, $relatedAt] = $this->nextAction($application, $now);

        return [
            'application' => $application,
            'action' => $action,
            'relatedAt' => $relatedAt,
            'timeline' => $this->timeline->page($applicationId, $page, 10, $now, $role === UserRole::Jobseeker, $group),
        ];
    }

    /** @return array{JobApplicationNextAction, ?DateTimeImmutable} */
    private function nextAction(JobApplication $application, DateTimeImmutable $now): array
    {
        if (in_array($application->status, [JobApplicationStatus::Submitted, JobApplicationStatus::Reviewing], true)) {
            return [JobApplicationNextAction::ReviewApplication, null];
        }
        if ($application->status !== JobApplicationStatus::Shortlisted) {
            return [JobApplicationNextAction::None, null];
        }
        if (! $application->hiringTargetReached && $application->offer?->at($now)->status === JobOfferStatus::Pending) {
            return [JobApplicationNextAction::RespondToOffer, $application->offer->expiresAt];
        }

        $active = $this->interviews->activeForApplication($application->id);
        $ended = null;
        $upcoming = null;
        $unconfirmed = null;
        foreach ($active as $interview) {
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

        return $ended ?? $upcoming ?? $unconfirmed ?? [
            $application->hiringTargetReached ? JobApplicationNextAction::None : JobApplicationNextAction::DecideNextStep,
            null,
        ];
    }
}
