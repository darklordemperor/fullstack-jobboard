# Hiring conversion cohorts

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Why does a hire today appear in last month’s report?

A cohort groups applications submitted in the selected date window. Later progress can change the results for an earlier group.

```mermaid
flowchart TD
    A["Choose Bangkok range"] --> B["Filter submission timestamps"]
    B --> C["Count progress in cohort"]
    B --> D["Exclude later submissions"]
```

## Follow the implementation

[GetJobHiringFunnel.php · L33–38](<../../backend/app/Application/JobApplications/UseCases/GetJobHiringFunnel.php#L33-L38>)

```php
        $zone = new DateTimeZone(JobListingDeadline::TIME_ZONE);
        $start = $from === null ? null : new DateTimeImmutable($from, $zone);
        $until = $to === null ? null : (new DateTimeImmutable($to, $zone))->modify('+1 day');
        $funnel = $listingId === null
            ? $this->repository->forWorkspace($employerId, $start, $until)
            : $this->repository->forListing($listingId, $start, $until);
```

Bangkok dates become a start and the day after the requested end. The operation selects a listing or a workspace.

[EloquentJobHiringFunnelRepository.php · L42–47](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobHiringFunnelRepository.php#L42-L47>)

```php
        $cohort
            ->when($from, fn ($query) => $query->where('applications.created_at', '>=', $from->setTimezone($utc)))
            ->when($until, fn ($query) => $query->where('applications.created_at', '<', $until->setTimezone($utc)))
            ->select('applications.id', 'applications.created_at', 'applications.status_changed_at', 'applications.status', 'applications.source')
            ->selectRaw('EXISTS (SELECT 1 FROM job_application_timeline_events WHERE job_application_id = applications.id AND type = ?) AS reviewed', ['application_reviewing'])
            ->selectRaw('EXISTS (SELECT 1 FROM job_application_timeline_events WHERE job_application_id = applications.id AND type = ?) AS shortlisted', ['application_shortlisted'])
```

The query compares UTC submission times against a half-open interval and checks for stage events with existence tests.

## Failure and recovery

Comparing a submission cohort to decisions made this month mixes two populations. Check date boundaries and ownership before exporting a report.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [a hiring report counts unique applications in the Thailand submission cohort](../../backend/tests/Feature/JobHiringFunnelApiTest.php#L11).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobHiringFunnelApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Account changes and audit history](audit.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Onboarding checklists](onboarding.md) · Next · [Hiring time reports](stage-reports.md)
