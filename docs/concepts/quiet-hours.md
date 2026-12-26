# Quiet hours

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why is a notification delayed overnight?

Mali mutes routine notices while asleep. The rule uses her notification time zone and can span midnight.

```mermaid
flowchart TD
    A["Notice created"] --> B["Within quiet period"]
    B --> C["Defer to local end"]
    B --> D["Continue normally"]
```

## Follow the implementation

[QuietHours.php · L13–19](../../backend/app/Infrastructure/Notifications/QuietHours.php#L13-L19)

```php
    public static function resume(object $user, bool $urgent = false): ?CarbonImmutable
    {
        if (empty($user->quiet_start) || empty($user->quiet_end) || ($urgent && $user->urgent_override)) {
            return null;
        }
        $at = CarbonImmutable::now($user->notification_timezone ?: 'Asia/Bangkok');
        $clock = $at->format('H:i');
```

Missing times or a permitted urgent override skip deferral. The default zone is Bangkok.

[QuietHours.php · L20–27](../../backend/app/Infrastructure/Notifications/QuietHours.php#L20-L27)

```php
        $from = $user->quiet_start;
        $to = $user->quiet_end;
        $inside = $from < $to ? ($clock >= $from && $clock < $to) : ($clock >= $from || $clock < $to);
        if (! $inside) {
            return null;
        }

        return ($clock >= $to ? $at->addDay() : $at)->setTimeFromTimeString($to.':00')->utc();
```

The interval includes its start and excludes its end. For an overnight window the next allowed instant can fall tomorrow. It is returned in UTC.

## Failure and recovery

Check both the urgent setting and the channel preference. A delayed notice can concern an offer that has since changed, so reopen the current record.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [offer delivery respects disabled channels and quiet hours](../../backend/tests/Feature/BatchFTest.php#L117).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchFTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Scheduled work and retention](scheduler.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Mail delivery receipts](mail-receipts.md) · Next · [Notification history](notification-history.md)
