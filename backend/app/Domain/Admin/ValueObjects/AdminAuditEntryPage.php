<?php

namespace App\Domain\Admin\ValueObjects;

use App\Domain\Admin\Entities\AdminAuditEntry;

final readonly class AdminAuditEntryPage
{
    /** @param list<AdminAuditEntry> $items */
    public function __construct(
        public array $items,
        public int $currentPage,
        public int $perPage,
        public int $lastPage,
        public int $total,
    ) {}
}
