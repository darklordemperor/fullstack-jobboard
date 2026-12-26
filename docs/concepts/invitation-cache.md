# Invitation totals in Redis

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## Why can one workspace’s invitation totals load faster on a second visit?

For large workspaces the server can reuse partial counts. INVITATION_STATISTICS defaults to false. Eligible reads need Redis and MySQL or PostgreSQL.

```mermaid
flowchart TD
    A["Read invitation totals"] --> B["Check versioned parts"]
    B --> C["Reuse valid counts"]
    B --> D["Aggregate on cache error"]
```

## Follow the implementation

[InvitationStatistics.php · L22–25](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php#L22-L25)

```php
    public function enabled(): bool
    {
        return config('cache.invitation_statistics') && config('cache.default') === 'redis' && in_array(DB::getDriverName(), ['mysql', 'pgsql'], true);
    }
```

The feature flag, cache store and driver are checked together. The totals method also checks ownership and transaction depth.

[InvitationStatistics.php · L55–65](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php#L55-L65)

```php
        $keys = [];
        foreach ($versions as $part => $revision) {
            $keys[$part] = "invite:v3:$owner:$generation:$part:$revision";
        }
        try {
            $parts = $this->cached($keys);
        } catch (\Throwable $error) {
            report($error);

            return $this->aggregate($base);
        }
```

Keys include owner, generation, partition and revision. A failed cache read is reported and the repository can aggregate live data.

## Failure and recovery

The reuse period is 3,600 seconds. Revision changes invalidate individual parts earlier. A fallback count can be expensive and does not protect every Redis-dependent feature.

The flag alone is insufficient. The [MySQL operating notes](../BATCH_J_PERFORMANCE.md) and [PostgreSQL prerequisites](../BATCH_K_DATABASES.md#operational-requirements) require version triggers installed separately from migrations. A bulk restore can bypass ordinary invalidation. Keep the feature disabled until version data and live SQL totals agree.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [falls back to live aggregates when the cache fails](../../backend/tests/Feature/InvitationStatisticsTest.php#L33).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InvitationStatisticsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Evolving offer storage](schema-history.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Invitation pagination](invitation-cursors.md) · Next · [Concurrent cache misses](cache-rebuild.md)
