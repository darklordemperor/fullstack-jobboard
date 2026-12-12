<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use Psr\Clock\ClockInterface;

final readonly class ManageSavedJobSearches
{
    public function __construct(private SavedJobSearchRepository $searches, private ClockInterface $clock) {}

    /** @return list<SavedJobSearch> */
    public function list(int $userId): array
    {
        return $this->searches->listForUser($userId);
    }

    /** @param array<string, mixed> $filters */
    public function save(int $userId, string $name, array $filters, bool $enabled): SavedJobSearch
    {
        return $this->searches->create($userId, $name, $filters, $enabled ? $this->clock->now() : null);
    }

    public function updateDigest(int $id, int $userId, bool $enabled, ?array $delivery = null): ?SavedJobSearch
    {
        return $this->searches->updateDigest($id, $userId, $enabled, $this->clock->now(), $delivery);
    }

    public function remove(int $id, int $userId): bool
    {
        return $this->searches->remove($id, $userId);
    }

    /** @param array<string, mixed> $filters */
    public function replace(int $id, int $userId, string $name, array $filters): ?SavedJobSearch
    {
        return $this->searches->replace($id, $userId, $name, $filters);
    }
}
