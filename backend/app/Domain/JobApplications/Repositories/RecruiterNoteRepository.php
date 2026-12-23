<?php

namespace App\Domain\JobApplications\Repositories;

use DateTimeImmutable;

interface RecruiterNoteRepository
{
    /** @return array{items: list<array{id: int, authorName: string, body: string, createdAt: string}>, pagination: array{currentPage: int, perPage: int, lastPage: int, total: int}} */
    public function page(int $applicationId, int $page): array;

    /** @return array{id: int, authorName: string, body: string, createdAt: string} */
    public function add(int $applicationId, int $authorId, string $authorName, string $body, DateTimeImmutable $at, ?string $clientKey = null): array;
}
