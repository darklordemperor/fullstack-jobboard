<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Contracts\NewJobAnnouncer;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Repositories\JobListingRepository;
use Psr\Clock\ClockInterface;

final readonly class PublishJobListing
{
    public function __construct(private JobListingRepository $jobListings, private ClockInterface $clock, private NewJobAnnouncer $announcer) {}

    public function execute(int $id, int $employerId): JobListing
    {
        return $this->jobListings->withLock($id, function () use ($id, $employerId): JobListing {
            $jobListing = $this->ownedJobListing($id, $employerId);

            $published = $this->jobListings->save($jobListing->publish($this->clock->now()));
            if ($jobListing->publishedAt === null) {
                $this->announcer->announce($published);
            }

            return $published;
        });
    }

    private function ownedJobListing(int $id, int $employerId): JobListing
    {
        $jobListing = $this->jobListings->findById($id) ?? throw new JobListingNotFound;

        if (! $jobListing->belongsTo($employerId)) {
            throw new JobListingAccessDenied;
        }

        return $jobListing;
    }
}
