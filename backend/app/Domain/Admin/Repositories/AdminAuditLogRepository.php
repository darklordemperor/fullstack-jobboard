<?php

namespace App\Domain\Admin\Repositories;

use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\ValueObjects\AdminAuditEntryPage;
use DateTimeImmutable;

interface AdminAuditLogRepository
{
    public function record(AdminAuditEntry $entry): void;

    public function search(
        ?string $search,
        ?AdminAuditAction $action,
        int $page,
        int $perPage,
        ?int $actorId = null,
        ?DateTimeImmutable $from = null,
        ?DateTimeImmutable $until = null,
    ): AdminAuditEntryPage;
}
