<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\DTOs\JobListingData;
use App\Domain\JobListings\Repositories\JobListingRepository;

final readonly class ImportJobListings
{
    public function __construct(private JobListingRepository $jobListings, private CreateJobListing $create) {}

    /**
     * Saves every job as a draft, or none of them.
     *
     * @param  list<JobListingData>  $jobs
     */
    public function execute(int $employerId, array $jobs): int
    {
        return $this->jobListings->atomically(function () use ($employerId, $jobs): int {
            foreach ($jobs as $job) {
                $this->create->execute($employerId, $job);
            }

            return count($jobs);
        });
    }
}
