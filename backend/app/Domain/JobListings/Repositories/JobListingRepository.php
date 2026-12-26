<?php

namespace App\Domain\JobListings\Repositories;

use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\ValueObjects\JobListingFacets;
use App\Domain\JobListings\ValueObjects\JobListingPage;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use App\Domain\JobListings\ValueObjects\JobListingStatusCounts;
use App\Domain\JobListings\ValueObjects\SalaryRange;
use Closure;
use DateTimeImmutable;

interface JobListingRepository
{
    public function searchPublished(JobListingSearchCriteria $criteria): JobListingPage;

    /**
     * Open jobs of the same category. The same location counts most, then a salary range that overlaps, then the date.
     *
     * @return list<JobListing>
     */
    public function similarTo(JobListing $jobListing, int $limit): array;

    /** @return list<int> */
    public function publishedIds(int $limit): array;

    public function searchByEmployer(
        int $employerId,
        ?JobListingStatus $status,
        int $page,
        int $perPage,
        ?string $search = null,
    ): JobListingPage;

    public function statusCountsByEmployer(int $employerId): JobListingStatusCounts;

    public function facets(): JobListingFacets;

    public function findById(int $id): ?JobListing;

    /**
     * @template TResult
     *
     * @param  Closure(): TResult  $operation
     * @return TResult
     */
    public function withLock(int $id, Closure $operation): mixed;

    /**
     * Saves everything the operation does, or nothing.
     *
     * @template TResult
     *
     * @param  Closure(): TResult  $operation
     * @return TResult
     */
    public function atomically(Closure $operation): mixed;

    /** @return list<string> "title|location" in lower case, of drafts and open jobs. */
    public function openTitles(int $employerId): array;

    public function findPublishedById(int $id): ?JobListing;

    public function create(
        int $employerId,
        string $title,
        string $description,
        string $location,
        EmploymentType $employmentType,
        string $category,
        SalaryRange $salary,
        string $currency,
        ?int $hiringTarget = null,
        ?string $applicationDeadline = null,
        array $screeningQuestions = [],
        ?string $workMode = null,
    ): JobListing;

    public function save(JobListing $jobListing): JobListing;

    public function closeExpiredBefore(string $today, DateTimeImmutable $closedAt): int;
}
