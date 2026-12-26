<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\Enums\ProfileVisibility;

/** Career profiles that jobseekers chose to show to other people. */
interface SharedProfileRepository
{
    /** @return array{visibility: string, resumeId: ?int} */
    public function sharing(int $jobseekerId): array;

    /** Returns false when the resume is not in the jobseeker's library. */
    public function share(int $jobseekerId, ProfileVisibility $visibility, ?int $resumeId): bool;

    /** @return array{items: list<array<string, mixed>>, page: int, lastPage: int, total: int} */
    public function page(string $viewerRole, string $search, int $page): array;

    /** @return array<string, mixed>|null Null when the viewer may not see this person. */
    public function find(int $viewerId, string $viewerRole, int $personId): ?array;

    /** The contents of the picture that this viewer may see. */
    public function photo(int $viewerId, string $viewerRole, int $personId): ?string;

    /** The resume that this viewer may download. */
    public function resumeId(int $viewerId, string $viewerRole, int $personId): ?int;

    /** @return list<array{id: int, title: string, sent: bool}> */
    public function openJobs(int $employerId, int $personId): array;

    /** Returns null when the person or job is unavailable, and false when this person already heard about or applied for the job. */
    public function contact(int $employerId, int $personId, int $listingId, string $message): ?bool;
}
