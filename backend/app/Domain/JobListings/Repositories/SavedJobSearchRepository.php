<?php

namespace App\Domain\JobListings\Repositories;

use App\Domain\JobListings\Entities\SavedJobSearch;
use Closure;
use DateTimeImmutable;

interface SavedJobSearchRepository
{
    /** @return list<SavedJobSearch> */
    public function listForUser(int $userId): array;

    /** @param array<string, mixed> $filters */
    public function create(int $userId, string $name, array $filters, ?DateTimeImmutable $enabledAt): SavedJobSearch;

    public function updateDigest(int $id, int $userId, bool $enabled, DateTimeImmutable $at, ?array $delivery = null): ?SavedJobSearch;

    /** @param array<string, mixed> $filters */
    public function replace(int $id, int $userId, string $name, array $filters): ?SavedJobSearch;

    public function remove(int $id, int $userId): bool;

    /** @return iterable<int> */
    public function enabledIds(string $day): iterable;

    /** @param Closure(SavedJobSearch): bool $operation */
    public function withDigestLock(int $id, Closure $operation): bool;

    /** @return array{id: string, count: int, titles: list<string>} */
    public function claimMatches(SavedJobSearch $search, DateTimeImmutable $at): array;

    public function markDigestSent(SavedJobSearch $search, string $day, int $count, DateTimeImmutable $at): void;
}
