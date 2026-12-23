<?php

namespace App\Domain\JobApplications\Repositories;

interface CandidateComparison
{
    public function forListing(int $ownerId, int $listingId, array $ids): array;
}
