<?php

namespace App\Application\Admin\UseCases;

use App\Application\Admin\DTOs\ListAdminAuditEntriesData;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\Admin\ValueObjects\AdminAuditEntryPage;
use DateTimeImmutable;
use DateTimeZone;

final readonly class ListAdminAuditEntries
{
    public function __construct(private AdminAuditLogRepository $auditLog) {}

    public function execute(ListAdminAuditEntriesData $data): AdminAuditEntryPage
    {
        $search = trim((string) $data->search);
        $utc = new DateTimeZone('UTC');

        return $this->auditLog->search(
            search: $search === '' ? null : $search,
            action: $data->action,
            page: $data->page,
            perPage: $data->perPage,
            actorId: $data->actorId,
            from: $data->from === null ? null : new DateTimeImmutable($data->from, $utc),
            until: $data->to === null ? null : (new DateTimeImmutable($data->to, $utc))->modify('+1 day'),
        );
    }
}
