# Interview reservations

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## What if Mali taps the same interview time twice?

A published choice represents one reservable time. The server must distinguish retrying that choice from booking a second meeting.

```mermaid
flowchart TD
    A["Repeat reservation"] --> B["Inspect locked choice"]
    B --> C["Return original interview"]
    B --> D["Reject conflicting booking"]
```

## Follow the implementation

[EloquentInterviewChoices.php · L61–66](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewChoices.php#L61-L66)

```php
        return DB::transaction(function () use ($listingId, $choiceId, $applicationId, $schedule, $recruiterId) {
            DB::table('job_applications')->where('id', $applicationId)->lockForUpdate()->first();
            $row = DB::table('interview_choices')->where('id', $choiceId)->where('job_listing_id', $listingId)->lockForUpdate()->first();
            if (! $row) {
                throw new \DomainException('This time is unavailable.');
            }
```

The transaction locks the application and a choice for the correct listing before checking availability.

[EloquentInterviewChoices.php · L67–73](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewChoices.php#L67-L73)

```php
            if ($row->interview_id && DB::table('interviews')->where('id', $row->interview_id)->where('job_application_id', $applicationId)->exists()) {
                return (int) $row->interview_id;
            }
            if ($row->interview_id || DB::table('interview_choices as c')->join('interviews as i', 'i.id', '=', 'c.interview_id')
                ->where('i.job_application_id', $applicationId)->whereIn('i.status', ['scheduled', 'confirmed'])->exists()) {
                throw new \DomainException('A time has already been reserved. Refresh the available options.');
            }
```

The same application can receive its existing interview ID again. Other occupied choices and a second active reservation fail.

## Failure and recovery

Refresh the available times after a conflict. A retry of the original choice and a request for a different choice have different outcomes.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [repeating a booking returns the same interview and a second active choice is rejected](../../backend/tests/Feature/InterviewChoicesApiTest.php#L51).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InterviewChoicesApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Calendar invitations](calendar.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Interview scheduling](interviews.md) · Next · [Reschedule proposals](rescheduling.md)
