# Onboarding checklists

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can a template change alter Mali’s existing tasks?

Acceptance copies the employer’s template into a checklist for this hire. Each task has a responsible side and a due date.

```mermaid
flowchart TD
    A["Accept offer"] --> B["Copy template and due dates"]
    B --> C["Responsible party completes"]
    B --> D["Wrong role cannot complete"]
```

## Follow the implementation

[EloquentOnboardingChecklist.php · L35–46](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentOnboardingChecklist.php#L35-L46)

```php
        $localAcceptance = $accepted->setTimezone(new \DateTimeZone('Asia/Bangkok'));
        foreach ($this->template($employer) as $position => $task) {
            $rows[] = [
                'job_application_id' => $application,
                'offer_key' => $offer,
                'position' => $position,
                'responsible' => $task['responsible'],
                'title' => $task['title'],
                'due_on' => $localAcceptance->modify(sprintf('+%d days', $task['daysAfterAcceptance']))->format('Y-m-d'),
            ];
        }
        DB::table('onboarding_tasks')->insert($rows);
```

The repository calculates calendar dates from Bangkok acceptance time and stores the offer key, title, position and role.

[EloquentOnboardingChecklist.php · L57–61](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentOnboardingChecklist.php#L57-L61)

```php
        $query = DB::table('onboarding_tasks')->where('job_application_id', $application)->where('offer_key', $offer)->where('id', $task)->where('responsible', $role);
        if (! $query->exists()) {
            return false;
        }
        $query->whereNull('completed_at')->update(['completed_at' => now('UTC')]);
```

Completion checks the application, offer, task and responsible role. Only an incomplete task receives a timestamp.

## Failure and recovery

A missing or wrong-role task returns false. Refresh the checklist and check responsibility. Future template edits apply to future checklists.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [onboarding templates are owner scoped and accepted offers keep their task snapshot](../../backend/tests/Feature/RecruitingWorkflowApiTest.php#L102).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingWorkflowApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Hiring time reports](stage-reports.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Offer acceptance and capacity](hiring.md) · Next · [Hiring conversion cohorts](hiring-funnel.md)
