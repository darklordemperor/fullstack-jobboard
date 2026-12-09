<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ReportJobListing
{
    public function __construct(
        private JobListingRepository $listings,
        private JobListingModerationRepository $moderation,
        private ClockInterface $clock,
    ) {}

    public function execute(int $listingId, int $reporterId, string $category, string $details): int
    {
        return $this->listings->withLock($listingId, function () use ($listingId, $reporterId, $category, $details): int {
            if ($this->moderation->hasReport($listingId, $reporterId)) {
                throw new DomainException('You have already reported this listing.');
            }

            $listing = $this->listings->findPublishedById($listingId) ?? throw new JobListingNotFound;

            return $this->moderation->submit($listing, $reporterId, $category, $details, $this->clock->now());
        });
    }
}
