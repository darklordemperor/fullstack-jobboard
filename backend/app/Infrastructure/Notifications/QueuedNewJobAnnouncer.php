<?php

namespace App\Infrastructure\Notifications;

use App\Application\JobListings\Contracts\NewJobAnnouncer;
use App\Domain\JobListings\Entities\JobListing;
use App\Infrastructure\Queue\NotifyCompanyFollowers;

final class QueuedNewJobAnnouncer implements NewJobAnnouncer
{
    public function announce(JobListing $jobListing): void
    {
        NotifyCompanyFollowers::dispatch($jobListing->id)->afterCommit();
    }
}
