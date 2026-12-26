# Hiring time reports

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Why can the team’s median look good while people are waiting?

Completed stages and active waits describe different groups. An applicant still under review contributes to the waiting measure.

```mermaid
flowchart TD
    A["Select cohort"] --> B["Separate stage records"]
    B --> C["Completed duration median"]
    B --> D["Current waiting median"]
```

## Follow the implementation

[EloquentStageDurationReport.php · L36–38](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentStageDurationReport.php#L36-L38)

```php
        foreach ((clone $cohort)->whereIn('a.status', array_keys($waiting))->select('a.status', 'a.status_changed_at', 'a.created_at')->cursor() as $row) {
            $waiting[$row->status][] = max(0, $now - CarbonImmutable::parse($row->status_changed_at ?? $row->created_at, 'UTC')->timestamp);
        }
```

The report measures open waits from the status change or creation time and prevents negative durations.

[EloquentStageDurationReport.php · L54–63](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentStageDurationReport.php#L54-L63)

```php
    private function hours(array $values): ?float
    {
        if ($values === []) {
            return null;
        }
        sort($values, SORT_NUMERIC);
        $n = count($values);

        return round(($values[intdiv($n - 1, 2)] + $values[intdiv($n, 2)]) / 7200, 2);
    }
```

Sorted durations supply the middle pair. Dividing their sum by 7,200 averages seconds into hours. No observations yield null.

## Failure and recovery

An empty cohort is different from a zero-hour wait. Check owner, listing and date filters before comparing medians. Sorting retains duration arrays in memory.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [stage report separates completed time and current waiting age](../../backend/tests/Feature/RecruitingWorkflowApiTest.php#L89).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingWorkflowApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Moderation appeals](appeals.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Hiring conversion cohorts](hiring-funnel.md) · Next · [Account changes and audit history](audit.md)
