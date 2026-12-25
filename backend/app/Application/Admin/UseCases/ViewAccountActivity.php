<?php

namespace App\Application\Admin\UseCases;

use App\Application\Admin\Contracts\AdminActionTransaction;
use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Repositories\AdminDashboardRepository;
use App\Domain\Admin\ValueObjects\AdminAccountActivity;
use DateTimeImmutable;

final readonly class ViewAccountActivity
{
    public function __construct(
        private AdminDashboardRepository $dashboards,
        private RecordAdminAuditEntry $recordAuditEntry,
        private AdminActionTransaction $transaction,
    ) {}

    /** Returns null when there is no such jobseeker or employer. */
    public function execute(int $adminId, int $userId): ?AdminAccountActivity
    {
        return $this->transaction->run(function () use ($adminId, $userId): ?AdminAccountActivity {
            $actor = $this->dashboards->findUserById($adminId);
            $activity = $this->dashboards->accountActivity($userId);
            if ($actor === null || $activity === null) {
                return null;
            }
            $this->recordAuditEntry->execute(new AdminAuditEntry(
                id: null,
                actorUserId: $actor->id,
                targetUserId: $activity->user->id,
                actorName: $actor->name,
                actorEmail: $actor->email,
                targetName: $activity->user->name,
                targetEmail: $activity->user->email,
                action: AdminAuditAction::AccountActivityViewed,
                previousValue: null,
                newValue: null,
                createdAt: new DateTimeImmutable,
            ));

            return $activity;
        });
    }
}
