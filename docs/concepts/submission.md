# Submitting once

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## What if the network fails just after Apply?

Mali needs one application for one opening. A database constraint makes that pair unique even if two requests reach the server together.

```mermaid
flowchart TD
    A["POST application"] --> B["Check listing and applicant pair"]
    B --> C["Insert once"]
    B --> D["Reject existing pair"]
```

## Follow the implementation

[2026_10_29_143500_create_job_applications_table.php · L13–14](../../backend/database/migrations/2026_10_29_143500_create_job_applications_table.php#L13-L14)

```php
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('applicant_id')->constrained('users')->cascadeOnDelete();
```

Foreign keys tie the record to an existing listing and applicant. The unique pair appears below these columns in the same migration.

[2026_10_29_143500_create_job_applications_table.php · L20–22](../../backend/database/migrations/2026_10_29_143500_create_job_applications_table.php#L20-L22)

```php
            $table->unique(['job_listing_id', 'applicant_id']);
            $table->index(['job_listing_id', 'status', 'updated_at']);
            $table->index(['applicant_id', 'updated_at']);
```

The first key rules out a second application. Separate indexes support employer stage lists and candidate history.

## Failure and recovery

A successful POST returns 201. A repeated submission can fail instead of replaying that response. Check application history after a timeout. Withdrawal retains the row.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [jobseeker can apply once to a published job](../../backend/tests/Feature/JobApplicationsApiTest.php#L22).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [PDF quarantine](file-scanning.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Review and screening questions](screening.md) · Next · [Resume ownership and cleanup](resume-storage.md)
