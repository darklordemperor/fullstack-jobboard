<?php

namespace App\Application\JobListings\Contracts;

use App\Domain\JobListings\Entities\JobListing;

/** Tells people who asked for it that a job is open for the first time. */
interface NewJobAnnouncer
{
    public function announce(JobListing $jobListing): void;
}
