# Private recruiter tasks

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can another recruiter see my reminder?

Two people can work in the same company while keeping individual reminders. Both identifiers must travel with the request.

```mermaid
flowchart TD
    A["Open reminders"] --> B["Match owner and recruiter"]
    B --> C["Show personal tasks"]
    B --> D["Exclude other tasks"]
```

## Follow the implementation

[RecruiterFollowUpController.php · L46–51](../../backend/app/Http/Controllers/Api/RecruiterFollowUpController.php#L46-L51)

```php
    private function scope(Request $request): array
    {
        abort_unless($request->user()->role === 'employer', 403);

        return [RecruitingWorkspaceAccess::employerId($request), (int) $request->user()->id];
    }
```

The controller requires an employer role and distinguishes workspace owner from current recruiter.

[RecruiterTools.php · L88–91](../../backend/app/Infrastructure/Persistence/Eloquent/RecruiterTools.php#L88-L91)

```php
    private function followUpRows(int $owner, int $recruiter): Builder
    {
        return DB::table('recruiter_follow_ups')->where(['owner_id' => $owner, 'recruiter_id' => $recruiter]);
    }
```

The query filters on both columns. The completion path uses this scoped query too.

## Failure and recovery

A missing task can belong to another workspace or person. Check the selected team before recreating a reminder.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [keeps private tasks in their workspace and delivers once while still due](../../backend/tests/Feature/RecruiterFollowUpTest.php#L10).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruiterFollowUpTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Scheduled reassignment](scheduled-plans.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Recruiter filter presets](filter-presets.md) · Next · [Workload redistribution](workload.md)
