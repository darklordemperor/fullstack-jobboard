<?php

namespace App\Application\Admin\DTOs;

use App\Domain\Admin\Enums\AdminAuditAction;

final readonly class ListAdminAuditEntriesData
{
    public function __construct(
        public ?string $search = null,
        public ?AdminAuditAction $action = null,
        public int $page = 1,
        public int $perPage = 10,
        public ?int $actorId = null,
        public ?string $from = null,
        public ?string $to = null,
    ) {}
}
