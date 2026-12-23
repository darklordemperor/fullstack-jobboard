<?php

namespace App\Application\Admin\UseCases;

use App\Application\Admin\Contracts\AdminActionTransaction;
use App\Application\Admin\DTOs\UpdateAdminUserData;
use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Repositories\AdminDashboardRepository;
use App\Domain\Admin\ValueObjects\AdminUserSummary;
use App\Domain\Auth\Enums\UserRole;
use DateTimeImmutable;
use DomainException;

final readonly class UpdateAdminUser
{
    public function __construct(
        private AdminDashboardRepository $dashboards,
        private RecordAdminAuditEntry $recordAuditEntry,
        private AdminActionTransaction $transaction,
    ) {}

    public function execute(UpdateAdminUserData $data): AdminUserSummary
    {
        return $this->transaction->run(function () use ($data): AdminUserSummary {
            $actor = $this->dashboards->findUserById($data->adminId);
            $target = $this->dashboards->findUserById($data->targetUserId);

            if ($actor === null) {
                throw new DomainException('Administrator not found.');
            }

            if ($target === null) {
                throw new DomainException('User not found.');
            }

            if ($data->adminId === $data->targetUserId) {
                if ($data->suspended === true) {
                    throw new DomainException('You cannot suspend your own account.');
                }

                if ($data->role !== null && $data->role !== UserRole::Admin) {
                    throw new DomainException('You cannot demote your own admin account.');
                }
            }

            if ($target->role === UserRole::Admin && ($data->suspended === true || ($data->role !== null && $data->role !== UserRole::Admin))) {
                $adminCount = $this->dashboards->countActiveAdmins();

                if ($adminCount <= 1) {
                    throw new DomainException('Cannot modify or suspend the last active administrator.');
                }
            }

            $updated = $this->dashboards->updateUser(
                userId: $data->targetUserId,
                role: $data->role,
                suspended: $data->suspended,
            );
            $recordedAt = new DateTimeImmutable;

            if ($data->role !== null && $data->role !== $target->role) {
                $this->record($actor, $target, AdminAuditAction::RoleChanged, $target->role->value, $updated->role->value, $recordedAt);
            }

            if ($data->suspended !== null && $updated->status !== $target->status) {
                $action = $data->suspended
                    ? AdminAuditAction::UserSuspended
                    : AdminAuditAction::UserReactivated;
                $this->record($actor, $target, $action, $target->status->value, $updated->status->value, $recordedAt);
            }

            return $updated;
        });
    }

    private function record(
        AdminUserSummary $actor,
        AdminUserSummary $target,
        AdminAuditAction $action,
        ?string $previousValue,
        ?string $newValue,
        DateTimeImmutable $recordedAt,
    ): void {
        $this->recordAuditEntry->execute(new AdminAuditEntry(
            id: null,
            actorUserId: $actor->id,
            targetUserId: $target->id,
            actorName: $actor->name,
            actorEmail: $actor->email,
            targetName: $target->name,
            targetEmail: $target->email,
            action: $action,
            previousValue: $previousValue,
            newValue: $newValue,
            createdAt: $recordedAt,
        ));
    }
}
