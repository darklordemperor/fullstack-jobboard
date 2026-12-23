<?php

namespace App\Domain\JobListings\Repositories;

interface JobListingTemplates
{
    /** @return list<array{id: int, name: string}> */
    public function names(int $employerId): array;

    public function draft(int $employerId, int $templateId): ?array;

    public function save(int $employerId, string $name, array $draft): void;

    public function rename(int $employerId, int $templateId, string $name): bool;

    public function delete(int $employerId, int $templateId): bool;
}
