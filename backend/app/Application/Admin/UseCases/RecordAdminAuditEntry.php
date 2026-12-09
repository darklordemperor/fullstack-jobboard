<?php

namespace App\Application\Admin\UseCases;

use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;

final readonly class RecordAdminAuditEntry
{
    public function __construct(private AdminAuditLogRepository $auditLog) {}

    public function execute(AdminAuditEntry $entry): void
    {
        $this->auditLog->record($entry);
    }
}
