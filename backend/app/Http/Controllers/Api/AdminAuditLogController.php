<?php

namespace App\Http\Controllers\Api;

use App\Application\Admin\DTOs\ListAdminAuditEntriesData;
use App\Application\Admin\UseCases\ListAdminAuditEntries;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\SearchAdminAuditEntriesRequest;
use App\Support\ApiResponse;
use DateTimeZone;
use Illuminate\Http\JsonResponse;

final class AdminAuditLogController extends Controller
{
    public function __invoke(
        SearchAdminAuditEntriesRequest $request,
        ListAdminAuditEntries $listAdminAuditEntries,
    ): JsonResponse {
        $page = $listAdminAuditEntries->execute(new ListAdminAuditEntriesData(
            search: $request->validated('search'),
            action: $request->enum('action', AdminAuditAction::class),
            page: $request->integer('page', 1),
            perPage: $request->integer('perPage', 10),
            actorId: $request->filled('actorId') ? $request->integer('actorId') : null,
            from: $request->validated('from'),
            to: $request->validated('to'),
        ));

        return ApiResponse::success([
            'items' => array_map(fn ($entry): array => [
                'id' => $entry->id,
                'actor' => [
                    'userId' => $entry->actorUserId,
                    'name' => $entry->actorName,
                    'email' => $entry->actorEmail,
                ],
                'target' => [
                    'userId' => $entry->targetUserId,
                    'name' => $entry->targetName,
                    'email' => $entry->targetEmail,
                ],
                'action' => $entry->action->value,
                'previousValue' => $entry->previousValue,
                'newValue' => $entry->newValue,
                'createdAt' => $entry->createdAt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.u\Z'),
            ], $page->items),
            'pagination' => [
                'currentPage' => $page->currentPage,
                'perPage' => $page->perPage,
                'lastPage' => $page->lastPage,
                'total' => $page->total,
            ],
        ], 'Admin audit log retrieved.')->header('Cache-Control', 'private, no-store');
    }
}
