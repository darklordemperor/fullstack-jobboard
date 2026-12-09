<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;

final readonly class SendJobOffer
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobListingRepository $jobListings,
        private JobApplicationTransaction $transaction,
        private JobApplicationNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $applicationId, int $employerId, string $terms, ?DateTimeImmutable $expiresAt): JobApplication
    {
        $updated = $this->transaction->run($applicationId, function () use ($applicationId, $employerId, $terms, $expiresAt): JobApplication {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
            if (! $application->belongsToEmployer($employerId)) {
                throw new JobApplicationAccessDenied;
            }

            $this->jobListings->findById($application->jobListingId)?->ensureHiringOpening();

            return $this->applications->save($application->sendOffer($terms, $this->clock->now(), $expiresAt));
        }, lockListing: true);

        $this->notifier->notifyApplicantOfOffer($updated);

        return $updated;
    }
}
