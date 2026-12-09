<?php

namespace App\Application\JobListings\Contracts;

use App\Domain\JobListings\Entities\SavedJobSearch;

interface SavedJobSearchDigestNotifier
{
    /** @param list<string> $titles */
    public function notify(SavedJobSearch $search, string $notificationId, int $count, array $titles): void;
}
