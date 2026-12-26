# Workload redistribution

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## What if a recruiter goes on leave after a preview?

The owner reviews proposed moves before applying them. A version represents the inputs and assignments used for that preview.

```mermaid
flowchart TD
    A["Preview assignments"] --> B["Compare current plan"]
    B --> C["Apply grouped moves"]
    B --> D["Request fresh preview"]
```

## Follow the implementation

[WorkloadRebalance.php · L71–75](../../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php#L71-L75)

```php
            $version = hash('sha256', json_encode([$owner, $date, $rows, $excluded, $names, $caps, $rules, $available, $moves], JSON_THROW_ON_ERROR));
            if ($token !== null) {
                if (! hash_equals($version, $token)) {
                    throw new \DomainException('Preview changed.');
                }
```

The transaction recalculates a fingerprint. A changed team, workload or plan can invalidate the supplied version.

[EloquentJobApplicationRepository.php · L154–160](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php#L154-L160)

```php
    public function assignRecruiters(array $recruiters, int $employerId, int $actorId, string $reason): bool
    {
        return DB::transaction(function () use ($recruiters, $employerId, $actorId, $reason): bool {
            $at = now('UTC')->format('Y-m-d H:i:s.u');
            foreach (array_chunk($recruiters, 500, true) as $chunk) {
                $current = JobApplicationModel::query()->whereKey(array_keys($chunk))
                    ->whereHas('jobListing', fn (Builder $query) => $query->where('employer_id', $employerId))
```

The assignment operation groups changes in chunks of 500. Grouping reduces repeated database work while retaining the plan’s transaction.

## Failure and recovery

After Preview changed, regenerate the plan and review the new totals. Large transactions can still hold locks across multiple chunks.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [preview explains blocked work and recalculates restored exclusions](../../backend/tests/Feature/BatchDTest.php#L11).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchDTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Recruiting deadlines](stage-reminders.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Private recruiter tasks](follow-ups.md) · Next · [Scheduled reassignment](scheduled-plans.md)
