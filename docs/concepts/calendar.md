# Calendar invitations

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## How does a calendar recognize a rescheduled interview?

Mali downloads a calendar file after a change. Its event identifier connects revisions while UTC start and end values describe the appointment.

```mermaid
flowchart TD
    A["Export interview"] --> B["Read appointment state"]
    B --> C["Write updated event"]
    B --> D["Mark cancelled event"]
```

## Follow the implementation

[interviewCalendarInvite.ts · L48–51](../../frontend/src/features/interviews/domain/calendar/interviewCalendarInvite.ts#L48-L51)

```ts
  const dtStart = formatUtcTimestamp(interview.scheduledAt);
  const dtEnd = formatUtcTimestamp(interview.endsAt);
  const cancelled = interview.status === "cancelled" || interview.status === "declined";
  const summary = `${cancelled ? "Cancelled: " : ""}Interview: ${interview.jobListing.title} (${interview.employer.name})`;
```

The builder normalizes the times and treats cancelled and declined interviews as cancellations.

[interviewCalendarInvite.ts · L71–75](../../frontend/src/features/interviews/domain/calendar/interviewCalendarInvite.ts#L71-L75)

```ts
    `UID:jobboard-interview-${interview.id}@jobboard.local`,
    `SEQUENCE:${interview.calendarSequence ?? 0}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
```

The file uses an interview-based UID and calendar sequence. Times may change without creating a new identity.

## Failure and recovery

A downloaded file cannot update an offline calendar on its own. Import the latest revision and check the dashboard. The file contains participant information.

## What to check

Compare two exports for the same synthetic interview before and after a time change. Expect the same UID and different DTSTART. Calendar client behavior requires a separate check.

Related · [Internal offer approval](offer-review.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Reschedule proposals](rescheduling.md) · Next · [Interview scorecards](scorecards.md)
