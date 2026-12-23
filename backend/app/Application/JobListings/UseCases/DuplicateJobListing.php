<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Repositories\JobListingRepository;
use DomainException;

final readonly class DuplicateJobListing
{
    public function __construct(
        private JobListingRepository $listings,
        private GetEmployerJobListing $ownedListing,
    ) {}

    public function execute(int $id, int $employerId, ?string $applicationDeadline = null): JobListing
    {
        return $this->listings->withLock($id, function () use ($id, $employerId, $applicationDeadline): JobListing {
            $source = $this->ownedListing->execute($id, $employerId);
            if ($source->moderationHidden) {
                throw new DomainException('A listing hidden by moderation cannot be duplicated.');
            }

            return $this->listings->create(
                employerId: $employerId,
                title: $source->title,
                description: $source->description,
                location: $source->location,
                employmentType: $source->employmentType,
                category: $source->category,
                salary: $source->salary,
                currency: $source->currency,
                hiringTarget: $source->hiringTarget,
                applicationDeadline: $applicationDeadline,
                workMode: $source->workMode,
                screeningQuestions: $source->screeningQuestions,
            );
        });
    }
}
