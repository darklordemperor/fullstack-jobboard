<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\Repositories\JobListingRounds;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class StartRecruitingRound
{
    public function __construct(
        private JobListingRepository $listings,
        private GetEmployerJobListing $getListing,
        private DuplicateJobListing $duplicate,
        private JobListingRounds $rounds,
        private ClockInterface $clock,
    ) {}

    public function execute(int $id, int $employer, string $deadline): int
    {
        return $this->listings->withLock($id, function () use ($id, $employer, $deadline): int {
            $listing = $this->getListing->execute($id, $employer);
            if ($listing->moderationHidden || $listing->status === JobListingStatus::Draft ||
                ($listing->status !== JobListingStatus::Closed && ! JobListingDeadline::passed($listing->applicationDeadline, $this->clock->now()))) {
                throw new DomainException('Only a closed or expired listing can start a new recruiting round.');
            }

            $existing = $this->rounds->successor($id);
            if ($existing !== null) {
                return $existing;
            }

            $draft = $this->duplicate->execute($id, $employer, $deadline);
            $this->rounds->link($id, $draft->id);

            return $draft->id;
        });
    }
}
