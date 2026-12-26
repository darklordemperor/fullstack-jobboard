# Interview scheduling

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can two employers book Mali for the same time?

Direct scheduling requires a shortlisted applicant and a future appointment. Both the employer and the candidate need a free interval.

```mermaid
flowchart TD
    A["Propose future slot"] --> B["Check both calendars"]
    B --> C["Schedule meeting"]
    B --> D["Choose another time"]
```

## Follow the implementation

[ScheduleInterview.php · L33–41](../../backend/app/Application/Interviews/UseCases/ScheduleInterview.php#L33-L41)

```php
            if (! $application->belongsToEmployer($data->employerId)) {
                throw new InterviewAccessDenied;
            }

            if ($application->status !== JobApplicationStatus::Shortlisted) {
                throw new DomainException('Only shortlisted applications can be scheduled for an interview.');
            }

            Interview::validateSchedule($data->scheduledAt, $data->durationMinutes, $this->clock->now());
```

The operation checks the owner and stage before validating the schedule. The duration must be 15 through 480 minutes.

[EloquentInterviewRepository.php · L71–82](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewRepository.php#L71-L82)

```php
        return InterviewModel::query()
            ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Confirmed->value])
            ->where(fn (Builder $query) => $query
                ->where('employer_id', $employerId)
                ->orWhere('candidate_id', $candidateId))
            ->where('scheduled_at', '<', $endsAt)
            ->where('scheduled_at', '>', $startsAt->modify('-8 hours'))
            ->when($ignoreInterviewId, fn (Builder $query, int $id) => $query->whereKeyNot($id))
            ->lockForUpdate()
            ->get(['id', 'scheduled_at', 'duration_minutes'])
            ->contains(fn (InterviewModel $model) => DateTimeImmutable::createFromInterface($model->scheduled_at)
                ->modify("+{$model->duration_minutes} minutes") > $startsAt);
```

The overlap query considers scheduled and confirmed meetings for either participant. It locks matches and compares actual end times. The eight-hour lookback matches the duration ceiling.

## Failure and recovery

Back-to-back appointments can meet at an endpoint. After a conflict refresh availability and pick a different time. SQLite cannot prove production row-lock behavior.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [overlapping employer or candidate schedules are rejected while adjacent times are allowed](../../backend/tests/Feature/InterviewsApiTest.php#L91).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InterviewsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Reschedule proposals](rescheduling.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Recruiting deadlines](stage-reminders.md) · Next · [Interview reservations](slot-booking.md)
