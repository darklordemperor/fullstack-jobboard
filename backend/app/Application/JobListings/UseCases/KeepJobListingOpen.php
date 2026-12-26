<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Repositories\JobListingRepository;
use Psr\Clock\ClockInterface;

final readonly class KeepJobListingOpen
{
    public function __construct(private JobListingRepository $jobListings, private ClockInterface $clock) {}

    public function execute(int $id, int $employerId): JobListing
    {
        return $this->jobListings->withLock($id, function () use ($id, $employerId): JobListing {
            $jobListing = $this->jobListings->findById($id) ?? throw new JobListingNotFound;
            if (! $jobListing->belongsTo($employerId)) {
                throw new JobListingAccessDenied;
            }

            return $this->jobListings->save($jobListing->keepOpen($this->clock->now()));
        });
    }
}
