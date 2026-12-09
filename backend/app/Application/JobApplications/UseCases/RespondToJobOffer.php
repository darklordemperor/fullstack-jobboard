<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Repositories\JobListingRepository;
use Psr\Clock\ClockInterface;

final readonly class RespondToJobOffer
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobListingRepository $jobListings,
        private JobApplicationTransaction $transaction,
        private JobApplicationNotifier $notifier,
        private InterviewRepository $interviews,
        private InterviewNotifier $interviewNotifier,
        private ClockInterface $clock,
        private OnboardingChecklist $checklist,
    ) {}

    public function execute(int $applicationId, int $applicantId, string $offerId, bool $accepted): JobApplication
    {
        [$updated, $changed, $cancelled] = $this->transaction->run($applicationId, function () use ($applicationId, $applicantId, $offerId, $accepted): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
            if (! $application->belongsToApplicant($applicantId)) {
                throw new JobApplicationAccessDenied;
            }

            $now = $this->clock->now();
            $decision = $application->respondToOffer($offerId, $accepted, $now);
            if ($decision === $application) {
                return [$application, false, []];
            }

            $listing = $accepted ? $this->jobListings->findById($application->jobListingId) : null;
            $listing?->ensureHiringOpening();

            $updated = $this->applications->save($decision);
            if ($listing !== null) {
                $this->checklist->initialize($applicationId, $offerId, $listing->employerId, $now);
            }
            if ($listing !== null && $listing->status !== JobListingStatus::Closed && $listing->hiringTarget === $listing->hiredCount + 1) {
                $this->jobListings->save($listing->close($now));
            }

            return [
                $updated,
                true,
                $accepted ? $this->interviews->cancelActiveForApplication($applicationId, $now) : [],
            ];
        }, lockListing: $accepted);

        if ($changed) {
            $this->notifier->notifyEmployerOfOfferDecision($updated);
        }
        foreach ($cancelled as $interview) {
            $this->interviewNotifier->notifyBothOfApplicationCancellation($interview, $updated->status);
        }

        return $updated;
    }
}
