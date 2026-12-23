<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\Auth\Enums\UserRole;
use DateTimeImmutable;

interface ApplicationMessageRepository
{
    public function inbox(int $workspaceId, int $viewerId, UserRole $role, bool $unreadOnly, int $page): array;

    public function page(int $applicationId, int $viewerId, UserRole $viewerRole, int $page): array;

    /** @return array{message: array, created: bool} */
    public function send(int $applicationId, int $authorId, string $authorName, UserRole $role, string $clientKey, string $body, DateTimeImmutable $at): array;

    public function markRead(int $applicationId, int $viewerId, int $throughId): bool;
}
