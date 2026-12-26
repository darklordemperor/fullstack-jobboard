# Scheduled work and retention

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why did a reminder stop arriving even though the site loads?

The scheduler is a process separate from the web server and queue worker. It starts recurring commands such as interview and onboarding reminders.

```mermaid
flowchart TD
    A["Scheduler tick"] --> B["Check due task and lock"]
    B --> C["Run eligible command"]
    B --> D["Skip overlapping run"]
```

## Follow the implementation

[console.php · L72](../../backend/routes/console.php#L72)

```php
Schedule::command(MonitoredScheduledTask::InterviewReminders->value)->everyMinute()->withoutOverlapping(5);
```

The interview command runs every minute and uses overlap prevention. The value five limits the lock lifetime in minutes.

[console.php · L201–203](../../backend/routes/console.php#L201-L203)

```php
Schedule::call(static function (OperationsRepository $operations, ClockInterface $clock): void {
    $operations->pruneBefore($clock->now()->modify('-30 days'));
})->name('prune-scheduled-task-runs')->dailyAt('03:30')->withoutOverlapping(15);
```

A daily task at 03:30 prunes monitored run records older than thirty days. This retention rule concerns scheduler history.

## Failure and recovery

Check scheduler status and recent run outcomes in admin operations. A missing old record may have been pruned. The schedule definition cannot prove a live process is ticking.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [only admins see scheduler results and safe metadata about failed queue jobs](../../backend/tests/Feature/AdminOperationsApiTest.php#L18).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AdminOperationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Optional Slack alerts](alerts.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Notification history](notification-history.md) · Next · [Server and database diagnostics](monitoring.md)
