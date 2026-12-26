# Bounded list queries

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## Does each additional applicant cost another database trip?

An employer opens a busy listing. Eager loading fetches related records together so the page need not query separately for every applicant.

```mermaid
flowchart TD
    A["Open applicant list"] --> B["Load relations in groups"]
    B --> C["Compare query counts"]
    B --> D["Investigate row-dependent growth"]
```

## Follow the implementation

[EloquentJobApplicationRepository.php · L93–96](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php#L93-L96)

```php
        $paginator = $this->ownedJobQuery($employerId, $jobListingId)
            ->with($this->relations())
            ->when($assignedRecruiterId !== null, fn (Builder $query) => $query->where('assigned_recruiter_id', $assignedRecruiterId))
            ->when($status, fn (Builder $query, JobApplicationStatus $status) => $query->where('status', $status->value))
```

An owner-scoped query requests relations up front, then applies optional recruiter and status filters.

[QueryCountTest.php · L53–59](../../backend/tests/Feature/QueryCountTest.php#L53-L59)

```php
    $add($user, $listing, 2);
    [$few, $small] = countQueries($request);
    $add($user, $listing, 6);
    [$many, $large] = countQueries($request);

    expect(strlen($large->getContent()))->toBeGreaterThan(strlen($small->getContent()))
        ->and($many)->toBe($few);
```

The test enlarges the fixture, checks the response grows and requires the same query count. Development also guards against lazy loading.

## Failure and recovery

A constant query count can still hide a slow scan or large response. Inspect the affected engine and filters before drawing latency conclusions.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the query count of a list does not grow with its rows](../../backend/tests/Feature/QueryCountTest.php#L45).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=QueryCountTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Invitation totals in Redis](invitation-cache.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Moderation appeals](appeals.md) · Next · [Invitation pagination](invitation-cursors.md)
