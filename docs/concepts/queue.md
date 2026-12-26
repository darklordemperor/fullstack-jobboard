# Queued notifications

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why can an employer see an application before receiving mail?

The saved application is authoritative. Notification work can run later through a Redis worker once the database transaction commits.

```mermaid
flowchart TD
    A["Commit business change"] --> B["Queue selected channels"]
    B --> C["Worker delivers"]
    B --> D["Retry or record failure"]
```

## Follow the implementation

[ApplicationNotification.php · L14–21](../../backend/app/Notifications/ApplicationNotification.php#L14-L21)

```php
abstract class ApplicationNotification extends Notification implements ShouldQueueAfterCommit
{
    use Queueable;

    public function withDelay(object $user, string $channel): ?CarbonImmutable
    {
        return QuietHours::resume($user, $this instanceof DeadlineNotification || $this instanceof JobOfferNotification);
    }
```

This notification base requests after-commit dispatch. User preferences and quiet hours can delay delivery further.

[docker-compose.yml · L38–41](../../docker-compose.yml#L38-L41)

```yaml
      context: ./backend
      dockerfile: Dockerfile
    command: php artisan queue:work redis --sleep=1 --tries=3 --timeout=60
    user: "${APP_UID:-33}:33"
```

The development worker listens on Redis with three attempts and a sixty-second timeout. The base notification supplies backoff delays of 15 and 60 seconds.

## Failure and recovery

If a notice is missing, check preferences, worker status and failed jobs before resending. The synchronous test driver cannot prove live Redis delivery.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [application notifications use the same role-scoped application link in-app and in mail](../../backend/tests/Feature/ApplicationNotificationDeliveryTest.php#L18).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=ApplicationNotificationDeliveryTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Quiet hours](quiet-hours.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Evolving offer storage](schema-history.md) · Next · [Mail delivery receipts](mail-receipts.md)
