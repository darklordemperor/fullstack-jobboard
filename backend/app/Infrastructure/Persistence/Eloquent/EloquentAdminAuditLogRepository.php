<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Admin\Entities\AdminAuditEntry as AdminAuditEntryEntity;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\Admin\ValueObjects\AdminAuditEntryPage;
use App\Models\AdminAuditEntry;
use App\Support\LikeQuery;
use DateTimeImmutable;
use Illuminate\Database\Eloquent\Builder;

final class EloquentAdminAuditLogRepository implements AdminAuditLogRepository
{
    public function record(AdminAuditEntryEntity $entry): void
    {
        AdminAuditEntry::query()->create([
            'actor_user_id' => $entry->actorUserId,
            'target_user_id' => $entry->targetUserId,
            'actor_name' => $entry->actorName,
            'actor_email' => $entry->actorEmail,
            'target_name' => $entry->targetName,
            'target_email' => $entry->targetEmail,
            'action' => $entry->action->value,
            'previous_value' => $entry->previousValue,
            'new_value' => $entry->newValue,
            'created_at' => $entry->createdAt,
        ]);
    }

    public function search(
        ?string $search,
        ?AdminAuditAction $action,
        int $page,
        int $perPage,
        ?int $actorId = null,
        ?DateTimeImmutable $from = null,
        ?DateTimeImmutable $until = null,
    ): AdminAuditEntryPage {
        $paginator = AdminAuditEntry::query()
            ->when($search !== null && $search !== '', function (Builder $query) use ($search): void {
                $pattern = LikeQuery::pattern($search);
                $query->where(function (Builder $nested) use ($pattern): void {
                    $nested->whereRaw("actor_name LIKE ? ESCAPE '!'", [$pattern])
                        ->orWhereRaw("actor_email LIKE ? ESCAPE '!'", [$pattern])
                        ->orWhereRaw("target_name LIKE ? ESCAPE '!'", [$pattern])
                        ->orWhereRaw("target_email LIKE ? ESCAPE '!'", [$pattern]);
                });
            })
            ->when($action, fn (Builder $query, AdminAuditAction $action) => $query->where('action', $action->value))
            ->when($actorId !== null, fn (Builder $query) => $query->where('actor_user_id', $actorId))
            ->when($from !== null, fn (Builder $query) => $query->where('created_at', '>=', $from))
            ->when($until !== null, fn (Builder $query) => $query->where('created_at', '<', $until))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(perPage: $perPage, pageName: 'page', page: $page);

        return new AdminAuditEntryPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    private function toEntity(AdminAuditEntry $entry): AdminAuditEntryEntity
    {
        return new AdminAuditEntryEntity(
            id: (int) $entry->id,
            actorUserId: $entry->actor_user_id === null ? null : (int) $entry->actor_user_id,
            targetUserId: $entry->target_user_id === null ? null : (int) $entry->target_user_id,
            actorName: (string) $entry->actor_name,
            actorEmail: (string) $entry->actor_email,
            targetName: (string) $entry->target_name,
            targetEmail: (string) $entry->target_email,
            action: AdminAuditAction::from((string) $entry->action),
            previousValue: $entry->previous_value === null ? null : (string) $entry->previous_value,
            newValue: $entry->new_value === null ? null : (string) $entry->new_value,
            createdAt: DateTimeImmutable::createFromInterface($entry->created_at),
        );
    }
}
