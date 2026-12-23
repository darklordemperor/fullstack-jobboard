<?php

namespace App\Domain\Admin\Entities;

use App\Domain\Admin\Enums\AdminAuditAction;
use DateTimeImmutable;

final readonly class AdminAuditEntry
{
    public function __construct(
        public ?int $id,
        public ?int $actorUserId,
        public ?int $targetUserId,
        public string $actorName,
        public string $actorEmail,
        public string $targetName,
        public string $targetEmail,
        public AdminAuditAction $action,
        public ?string $previousValue,
        public ?string $newValue,
        public DateTimeImmutable $createdAt,
    ) {}
}
