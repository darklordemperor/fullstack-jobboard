# Reschedule proposals

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Does requesting another time cancel the original appointment?

Mali proposes a different time. A pending proposal keeps the current meeting in place while the employer considers it.

```mermaid
flowchart TD
    A["Candidate proposes"] --> B["Employer decides"]
    B --> C["Move to valid new time"]
    B --> D["Keep original after decline"]
```

## Follow the implementation

[Interview.php · L129–135](<../../backend/app/Domain/Interviews/Entities/Interview.php#L129-L135>)

```php
        $proposal = $this->rescheduleProposal;
        if (! $this->status->isActive() || $proposal?->status !== RescheduleProposalStatus::Pending || $proposal->id !== $requestId) {
            throw new DomainException('This reschedule request is no longer pending.');
        }
        if ($accepted && $proposal->scheduledAt <= $at) {
            throw new DomainException('The proposed interview time has already passed.');
        }
```

The request ID must identify a pending proposal for an active interview. Accepting a time that has already passed fails.

[Interview.php · L137–146](<../../backend/app/Domain/Interviews/Entities/Interview.php#L137-L146>)

```php
        $interview = $accepted ? $this->reschedule(
            scheduledAt: $proposal->scheduledAt,
            durationMinutes: $this->durationMinutes,
            timezone: $proposal->timezone,
            location: $this->location,
            notes: $this->notes,
            changedAt: $at,
        ) : $this;

        return $interview->copy(rescheduleProposal: $proposal->resolve($accepted, $at), updatedAt: $at);
```

Acceptance uses the proposed time and zone with existing duration and location. Declining retains the interview and records the proposal decision.

## Failure and recovery

Refresh both calendars after a stale proposal or scheduling conflict. The candidate should keep the existing time until the new one is confirmed.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the owner can decide a candidate proposal while old decisions and duplicate requests are rejected](../../backend/tests/Feature/InterviewsApiTest.php#L430).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InterviewsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Interview scorecards](scorecards.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Interview reservations](slot-booking.md) · Next · [Calendar invitations](calendar.md)
