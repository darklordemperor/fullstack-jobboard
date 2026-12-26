# Application timeline

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## How can two offers appear in one history?

Mali wants to inspect an earlier decision. The timeline combines several kinds of records instead of showing only the latest application status.

```mermaid
flowchart TD
    A["Open history"] --> B["Combine ordered events"]
    B --> C["Show event detail when available"]
    B --> D["Show milestone label otherwise"]
```

## Follow the implementation

[EloquentJobApplicationTimeline.php · L66–68](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php#L66-L68)

```php
        $paginator = DB::query()->fromSub($events, 'timeline')->when($group, fn ($q) => $q->where('type', 'like', $group.'_%'))
            ->orderByDesc('occurred_at')->orderByDesc('source')->orderByDesc('id')
            ->paginate(perPage: $perPage, page: $page);
```

The combined query sorts by time, source and ID before paging. Source and ID break timestamp ties.

[JobApplicationTimeline.tsx · L60–64](../../frontend/src/features/applications/presentation/components/JobApplicationTimeline.tsx#L60-L64)

```tsx
            <li key={event.key} className="py-3 first:pt-1 last:pb-1">
              {candidate && applicationId && !event.type.startsWith("offer_extension_") && /^(interview|offer)_/.test(event.type)
                ? <EventRecord key={applicationId+"-"+event.key} applicationId={applicationId} event={event} />
                : <p className="text-sm font-semibold text-slate-900">{candidate?<a className="underline" href={eventDestination(event.type,!!offer,!!onboarding)}>{t(eventLabels[event.type])}</a>:t(eventLabels[event.type])}</p>}
              <time dateTime={event.occurredAt} className="text-xs text-slate-500">{timestamp.format(new Date(event.occurredAt))}</time>
```

React identifies rows by event key and directs eligible candidate events to a detail control.

## Failure and recovery

Historical migrations can only reconstruct milestones retained by earlier schemas. An absent entry alone cannot prove an action never occurred.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [application detail is private and follows the hiring journey for both participants](../../backend/tests/Feature/JobApplicationTimelineApiTest.php#L12).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationTimelineApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Candidate account closure](closure.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [PDF quarantine](file-scanning.md) · Next · [Personal data export](data-export.md)
