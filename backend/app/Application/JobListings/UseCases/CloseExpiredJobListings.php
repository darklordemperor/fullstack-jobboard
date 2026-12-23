<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use Psr\Clock\ClockInterface;

final readonly class CloseExpiredJobListings
{
    public function __construct(private JobListingRepository $listings, private ClockInterface $clock) {}

    public function execute(): int
    {
        $now = $this->clock->now();

        return $this->listings->closeExpiredBefore(JobListingDeadline::today($now), $now);
    }
}
