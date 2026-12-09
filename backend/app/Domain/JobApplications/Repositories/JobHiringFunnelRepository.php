<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\ValueObjects\JobHiringFunnel;
use DateTimeImmutable;

interface JobHiringFunnelRepository
{
    public function forListing(int $listingId, ?DateTimeImmutable $from, ?DateTimeImmutable $until): JobHiringFunnel;

    public function forWorkspace(int $employerId, ?DateTimeImmutable $from, ?DateTimeImmutable $until): JobHiringFunnel;
}
