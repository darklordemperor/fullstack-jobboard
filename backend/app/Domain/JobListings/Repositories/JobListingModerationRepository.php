<?php

namespace App\Domain\JobListings\Repositories;

use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Enums\JobListingReviewAction;
use DateTimeImmutable;

interface JobListingModerationRepository
{
    public function hasReport(int $listingId, int $reporterId): bool;

    public function submit(JobListing $listing, int $reporterId, string $category, string $details, DateTimeImmutable $at): int;

    /** @return array{items: list<array<string, mixed>>, pagination: array<string, int>} */
    public function search(string $status, int $page, int $perPage): array;

    /** @return array<string, mixed>|null */
    public function findReport(int $id): ?array;

    /** @return array{items: list<array<string, mixed>>, pagination: array<string, int>} */
    public function history(int $listingId, int $page): array;

    public function latestHideReportId(int $listingId): ?int;

    /** @return array{id: int, status: string, feedback: ?string, submittedAt: string, reviewedAt: ?string, snapshot: array<string, mixed>}|null */
    public function latestRevision(int $reportId): ?array;

    /** @return array{status: string, feedback: ?string, submittedAt: ?string, reviewedAt: ?string}|null */
    public function employerStatus(int $listingId): ?array;

    public function submitRevision(int $reportId, JobListing $listing, DateTimeImmutable $at): void;

    public function recordDecision(int $listingId, int $reportId, int $adminId, JobListingReviewAction $action, string $reason, DateTimeImmutable $at, ?string $employerFeedback = null, ?int $revisionId = null): void;
}
