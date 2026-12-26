# Scheduled reassignment

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can a queued handover still apply after staffing changes?

An owner approves a future transfer of applications. The scheduler checks due plans and must avoid applying work twice.

```mermaid
flowchart TD
    A["Due plan"] --> B["Lock and recheck"]
    B --> C["Apply eligible moves"]
    B --> D["Record skip or failure"]
```

## Follow the implementation

[console.php · L195](<../../backend/routes/console.php#L195>)

```php
Schedule::command('applications:run-reassignments')->everyMinute()->withoutOverlapping(10);
```

The reassignment command runs every minute with a ten-minute overlap lock.

[ScheduledReassignments.php · L51–61](<../../backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php#L51-L61>)

```php
                DB::transaction(function () use ($job, $due, $active) {
                    $plan = (clone $due)->where('id', $job->id)->lockForUpdate()->first();
                    if (! $plan) {
                        return;
                    }
                    $status = $this->execute($plan, $active);
                    DB::table('reassignment_plans')->where('id', $job->id)->update(['status' => $status, 'finished_at' => now('UTC')]);
                }, 3);
            } catch (\Throwable $error) {
                (clone $due)->where('id', $job->id)->update(['status' => $error instanceof \DomainException ? 'skipped' : 'failed', 'finished_at' => now('UTC')]);
                if (! $error instanceof \DomainException) {
```

The runner locks a still-due plan and saves the execution outcome. A business conflict is recorded as skipped while other exceptions can mark it failed.

## Failure and recovery

Check plan history and current assignments before scheduling again. A skipped plan calls for a new review of the proposed moves.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [scheduled moves recheck the approved set and only execute once](../../backend/tests/Feature/BatchETest.php#L44).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchETest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Interview scheduling](interviews.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Workload redistribution](workload.md) · Next · [Recruiting deadlines](stage-reminders.md)
