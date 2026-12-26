# Account changes and audit history

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## Who changed an employer’s role?

An administrator changes a platform account. The audit trail records an actor and target so reviewers can reconstruct the change.

```mermaid
flowchart TD
    A["Admin changes account"] --> B["Check authority"]
    B --> C["Save and record changes"]
    B --> D["Reject unsafe update"]
```

## Follow the implementation

[UpdateAdminUser.php · L25–28](../../backend/app/Application/Admin/UseCases/UpdateAdminUser.php#L25-L28)

```php
        return $this->transaction->run(function () use ($data): AdminUserSummary {
            $actor = $this->dashboards->findUserById($data->adminId);
            $target = $this->dashboards->findUserById($data->targetUserId);

```

The operation reads both identities inside one transaction. It checks self-management and active administrator limits before writing.

[UpdateAdminUser.php · L62–70](../../backend/app/Application/Admin/UseCases/UpdateAdminUser.php#L62-L70)

```php
            if ($data->role !== null && $data->role !== $target->role) {
                $this->record($actor, $target, AdminAuditAction::RoleChanged, $target->role->value, $updated->role->value, $recordedAt);
            }

            if ($data->suspended !== null && $updated->status !== $target->status) {
                $action = $data->suspended
                    ? AdminAuditAction::UserSuspended
                    : AdminAuditAction::UserReactivated;
                $this->record($actor, $target, $action, $target->status->value, $updated->status->value, $recordedAt);
```

Changed roles and suspension states generate separate audit actions. An unchanged field does not need a change record.

## Failure and recovery

A failed transaction should leave neither a partial update nor a success record. Limit access to the history because it includes personal details.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [admin can search and filter immutable audit history](../../backend/tests/Feature/AdminDashboardApiTest.php#L226).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AdminDashboardApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Bounded list queries](eager-loading.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Hiring time reports](stage-reports.md) · Next · [Moderation appeals](appeals.md)
