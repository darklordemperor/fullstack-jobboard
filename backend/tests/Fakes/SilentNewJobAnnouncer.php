<?php

namespace Tests\Fakes;

use App\Application\JobListings\Contracts\NewJobAnnouncer;
use App\Domain\JobListings\Entities\JobListing;

final class SilentNewJobAnnouncer implements NewJobAnnouncer
{
    public function announce(JobListing $jobListing): void {}
}
