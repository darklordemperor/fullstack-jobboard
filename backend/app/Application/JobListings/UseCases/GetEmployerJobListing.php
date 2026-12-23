<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;

final readonly class GetEmployerJobListing
{
    public function __construct(
        private JobListingRepository $jobListings,
        private JobListingModerationRepository $moderation,
    ) {}

    public function execute(int $id, int $employerId): JobListing
    {
        $jobListing = $this->jobListings->findById($id) ?? throw new JobListingNotFound;

        if (! $jobListing->belongsTo($employerId)) {
            throw new JobListingAccessDenied;
        }

        return $jobListing;
    }

    /** @return array{status: string, feedback: ?string, submittedAt: ?string, reviewedAt: ?string}|null */
    public function moderationStatus(JobListing $listing): ?array
    {
        return $this->moderation->employerStatus($listing->id);
    }
}
