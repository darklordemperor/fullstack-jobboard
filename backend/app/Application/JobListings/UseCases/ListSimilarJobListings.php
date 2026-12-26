<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Repositories\JobListingRepository;

final readonly class ListSimilarJobListings
{
    public const int LIMIT = 4;

    public function __construct(private JobListingRepository $jobListings, private GetPublishedJobListing $getListing) {}

    /** @return list<JobListing> */
    public function execute(int $id): array
    {
        return $this->jobListings->similarTo($this->getListing->execute($id), self::LIMIT);
    }
}
