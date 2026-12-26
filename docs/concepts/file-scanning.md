# PDF quarantine

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Why is an uploaded resume unavailable?

The system can accept a document for inspection before it is ready to download. A scanner verdict controls availability for tracked files.

```mermaid
flowchart TD
    A["PDF in quarantine"] --> B["Read verdict"]
    B --> C["Clean allows access"]
    B --> D["Unavailable waits for retry"]
```

## Follow the implementation

[PrivateFileScans.php · L47–48](../../backend/app/Infrastructure/Storage/PrivateFileScans.php#L47-L48)

```php
        $rows = DB::table('private_file_scans')->whereIn('status', ['pending', 'unavailable'])
            ->where('retry_at', '<=', now())->orderBy('retry_at')->limit(20)->get();
```

Each pass takes up to twenty due pending or unavailable rows. An unavailable scanner moves the next attempt five minutes ahead.

[JobApplicationResource.php · L38–42](../../backend/app/Http/Resources/JobApplicationResource.php#L38-L42)

```php
            'resume' => [
                'available' => $application->resume !== null && in_array($scan, [null, 'clean'], true),
                ...($application->resume === null ? [] : ['scanStatus' => $scan ?? 'legacy']),
                'originalName' => $application->resume?->originalName,
                'size' => $application->resume?->size,
```

The response distinguishes a clean result from legacy files without a scan row. Pending, rejected and unavailable results do not advertise availability.

## Failure and recovery

Legacy availability is not proof of a clean scan. Check the scan backlog and scanner configuration when files remain unavailable. A simulated scanner cannot certify real files.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [a saved resume stays private through scanner failure and is downloadable after a clean verdict](../../backend/tests/Feature/JobBoardWorkflowExtensionsTest.php#L130).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobBoardWorkflowExtensionsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Personal data export](data-export.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Resume ownership and cleanup](resume-storage.md) · Next · [Application timeline](timeline.md)
