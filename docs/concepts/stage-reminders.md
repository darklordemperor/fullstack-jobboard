# Recruiting deadlines

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Why did the recruiter receive a second stage reminder?

An employer sets a target time for each stage. A due-soon alert and an overdue alert describe different points in that stage.

```mermaid
flowchart TD
    A["Hourly scan"] --> B["Compare stage due time"]
    B --> C["Notify eligible recruiter"]
    B --> D["Skip distant deadline"]
```

## Follow the implementation

[RecruitingSlaReminders.php · L52–56](../../backend/app/Infrastructure/Persistence/Eloquent/RecruitingSlaReminders.php#L52-L56)

```php
            $due = $entered->addDays($limits[$item->status]);
            $recipient = User::query()->where('role', 'employer')->whereNull('suspended_at')->find($item->assigned_recruiter_id);
            if ($due->isAfter($now->addDay()) || $recipient === null) {
                return 0;
            }
```

The due time comes from stage entry and a day limit. Distant deadlines or missing recipients are skipped here.

[RecruitingSlaReminders.php · L87–95](../../backend/app/Infrastructure/Persistence/Eloquent/RecruitingSlaReminders.php#L87-L95)

```php
        $created = DB::table('recruiting_sla_deliveries')->insertOrIgnore([
            'application_id' => $item->id, 'recruiter_id' => $recipient->id, 'stage' => $item->status,
            'entered_at' => $entered->format('Y-m-d H:i:s.u'), 'event' => $overdue ? 'overdue' : 'due-soon',
        ]);
        if (! $created) {
            return false;
        }
        $recipient->notifyNow(new RecruitingSlaReminder($item->id, $item->title, $overdue, $owner === $recipient->id ? null : $owner));

```

The delivery record distinguishes the event and stage entry before notifying. The hourly job also handles escalation.

## Failure and recovery

A scheduler delay can postpone a warning. Check the assignment and current stage before investigating delivery. An alert does not move the application.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [assigned recruiters receive each upcoming and overdue SLA reminder once per stage](../../backend/tests/Feature/JobBoardWorkflowExtensionsTest.php#L238).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobBoardWorkflowExtensionsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Interview reservations](slot-booking.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Scheduled reassignment](scheduled-plans.md) · Next · [Interview scheduling](interviews.md)
