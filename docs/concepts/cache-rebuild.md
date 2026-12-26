# Concurrent cache misses

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## What if several recruiters open a cold inbox together?

A cold read needs new totals. A rebuild lock gives one caller time to populate missing ranges while others wait.

```mermaid
flowchart TD
    A["Missing totals"] --> B["Wait and reread"]
    B --> C["Reuse completed work"]
    B --> D["Rebuild remaining ranges"]
```

## Follow the implementation

[InvitationStatistics.php · L15–20](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php#L15-L20)

```php
    private const int REUSE_SECONDS = 3600;

    /** Larger rebuilds run in batches of this many ranges, and each batch is saved as it finishes. */
    private const int RANGES_PER_QUERY = 10;

    private const int REBUILD_WAIT_SECONDS = 20;
```

The repository sets a twenty-second wait and groups up to ten ranges per query.

[InvitationStatistics.php · L97–104](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php#L97-L104)

```php
        $lock = Cache::lock("invite:rebuild:$owner", 120);
        $parts = [];
        try {
            $lock->block(self::REBUILD_WAIT_SECONDS);
            $parts = $this->cached($missing);
        } catch (LockTimeoutException) {
            $parts = $this->cached($missing);
        } catch (\Throwable $error) {
```

A workspace lock has a 120-second lease. After waiting or timing out, callers look for newly populated entries again.

## Failure and recovery

Remaining gaps can still trigger duplicate calculation. Scheduled warming runs every five minutes for eligible workspaces. Measure cold and warm paths separately.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [waits for another request to rebuild a large workspace and reuses its totals](../../backend/tests/Feature/InvitationStatisticsTest.php#L90).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InvitationStatisticsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Queued notifications](queue.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Invitation totals in Redis](invitation-cache.md) · Next · [Evolving offer storage](schema-history.md)
