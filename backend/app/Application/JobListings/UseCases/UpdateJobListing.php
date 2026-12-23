<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\DTOs\JobListingData;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\SalaryRange;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class UpdateJobListing
{
    public function __construct(
        private JobListingRepository $jobListings,
        private JobListingModerationRepository $moderation,
        private ClockInterface $clock,
    ) {}

    public function execute(int $id, int $employerId, JobListingData $data, bool $submitForReview = false): JobListing
    {
        return $this->jobListings->withLock($id, function () use ($id, $employerId, $data, $submitForReview): JobListing {
            $jobListing = $this->ownedJobListing($id, $employerId);
            $reportId = $jobListing->moderationHidden ? $this->moderation->latestHideReportId($id) : null;
            if ($submitForReview && $reportId === null) {
                throw new DomainException('Only listings hidden by moderation can be submitted for review.');
            }
            if ($reportId !== null && ($this->moderation->latestRevision($reportId)['status'] ?? null) === 'pending') {
                throw new DomainException('This revision is awaiting review. Changes can be made after the decision.');
            }

            $now = $this->clock->now();
            $updated = $jobListing->updateDetails(
                title: $data->title,
                description: $data->description,
                location: $data->location,
                employmentType: $data->employmentType,
                category: $data->category,
                salary: new SalaryRange($data->salaryMinimum, $data->salaryMaximum),
                updatedAt: $now,
                hiringTarget: $data->hasHiringTarget ? $data->hiringTarget : $jobListing->hiringTarget,
                applicationDeadline: $data->hasApplicationDeadline ? $data->applicationDeadline : $jobListing->applicationDeadline,
                workMode: $data->hasWorkMode ? $data->workMode : $jobListing->workMode,
                screeningQuestions: $data->screeningQuestions,
            );

            if ($submitForReview && $reportId !== null) {
                if ($updated->status === JobListingStatus::Closed) {
                    throw new DomainException('A closed listing cannot be submitted for review.');
                }
                $this->moderation->submitRevision($reportId, $updated, $now);
            }

            return $this->jobListings->save($updated);
        });
    }

    private function ownedJobListing(int $id, int $employerId): JobListing
    {
        $jobListing = $this->jobListings->findById($id) ?? throw new JobListingNotFound;

        if (! $jobListing->belongsTo($employerId)) {
            throw new JobListingAccessDenied;
        }

        return $jobListing;
    }
}
