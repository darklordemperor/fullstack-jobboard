# Personal data export

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## What does Mali receive when she requests her data?

Before closing her account Mali wants a private copy. The API streams JSON so it can read application history in batches.

```mermaid
flowchart TD
    A["Export request"] --> B["Check jobseeker role"]
    B --> C["Stream personal records"]
    B --> D["403 for other roles"]
```

## Follow the implementation

[CandidateDataExportController.php · L17–23](../../backend/app/Http/Controllers/Api/CandidateDataExportController.php#L17-L23)

```php
        $user = $request->user();
        abort_unless($user->role === 'jobseeker', 403);

        $applications = $user->jobApplications()->with('jobListing:id,title')->lazyById(200)->map(
            static fn (JobApplication $application): array => [
                'id' => $application->id,
                'jobTitle' => $application->jobListing?->title,
```

The request must come from a jobseeker. Related job titles load alongside batches of 200 applications belonging to that user.

[CandidateDataExportController.php · L35–41](../../backend/app/Http/Controllers/Api/CandidateDataExportController.php#L35-L41)

```php
        return response()->streamJson([
            'preferences' => $plans->preferences($user->id),
            'consents' => $consents->active($user->id),
            'organizer' => [
                'tracking' => (bool) $user->refresh()->track_recent,
                ...$plans->organizerExport($user->id),
            ],
```

The stream includes preferences, active consents and organizer data for that identity.

## Failure and recovery

An interrupted download can leave incomplete JSON. Request a new copy, keep it private and avoid treating a personal export as a database backup.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [only the authenticated candidate can download their profile and applications](../../backend/tests/Feature/CandidateDataExportApiTest.php#L6).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=CandidateDataExportApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Future recruiting consent](talent-consent.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Application timeline](timeline.md) · Next · [Candidate account closure](closure.md)
