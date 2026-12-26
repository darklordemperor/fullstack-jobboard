# Saved search digests

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why does a scheduled search sometimes stay quiet?

Mali enables an alert. A digest groups matching openings so a scheduler tick need not produce a message.

```mermaid
flowchart TD
    A["Minute tick"] --> B["Due search with matches"]
    B --> C["Notify and record day"]
    B --> D["Skip this search"]
```

## Follow the implementation

[console.php · L50–53](../../backend/routes/console.php#L50-L53)

```php
Schedule::command(MonitoredScheduledTask::SavedSearchDigest->value, ['--scheduled'])
    ->everyMinute()
    ->timezone(SendSavedJobSearchDigests::TIME_ZONE)
    ->withoutOverlapping(60);
```

The scheduler checks every minute in the configured time zone and prevents overlapping command runs.

[SendSavedJobSearchDigests.php · L37–45](../../backend/app/Application/JobListings/UseCases/SendSavedJobSearchDigests.php#L37-L45)

```php
                $delivered = $this->searches->withDigestLock($id, function (SavedJobSearch $search) use ($cutoff, $at, $scheduled): bool {
                    $day = $search->dueDay($at, $scheduled);
                    if ($day === null) {
                        return false;
                    }
                    $matches = $this->searches->claimMatches($search, $cutoff);
                    if ($matches['count'] === 0) {
                        return false;
                    }
```

Under a search lock the operation checks the due day and claims matches. It skips an empty set and records successful sends after notifying.

## Failure and recovery

Failures are collected per search. Check scheduled run history and failed IDs before any retry. A recorded send does not prove someone read it.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [digests use catalog filters and visibility and send each match once across runs](../../backend/tests/Feature/SavedJobSearchApiTest.php#L46).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=SavedJobSearchApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Career profile snapshots](career-profile.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Saved jobs](bookmarks.md) · Next · [Weekly goals](weekly-goals.md)
