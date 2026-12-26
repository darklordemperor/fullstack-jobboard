# Draft autosave

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## What if Mali edits a cover letter in two tabs?

A draft is a private working copy. The form waits for a pause before writing, and a revision identifies which copy the editor started with.

```mermaid
flowchart TD
    A["Edit draft"] --> B["Wait and check revision"]
    B --> C["Save newer copy"]
    B --> D["Stop on conflict"]
```

## Follow the implementation

[JobApplicationForm.tsx · L259–264](../../frontend/src/features/applications/presentation/components/JobApplicationForm.tsx#L259-L264)

```tsx
  useEffect(() => {
    if (!draftChanged || loadingDraft || draftLoadFailed || draftAction || draftConflict || autosaveFailed
      || review || isSubmitting || refreshingScreening || needsScreeningRefresh || resumeError || confirmDiscard) return;

    const timer = setTimeout(() => autosave(), 1500);
    return () => clearTimeout(timer);
```

A 1.5 second timer runs only while edits are eligible. Cleanup cancels the previous timer when the effect changes.

[ManageJobApplicationDraft.php · L111–113](../../backend/app/Application/JobApplications/UseCases/ManageJobApplicationDraft.php#L111-L113)

```php
        if ($expectedRevision !== null && $expectedRevision !== ($draft?->revision ?? 'missing')) {
            throw new JobApplicationDraftConflict;
        }
```

The server checks a supplied revision against the stored version, including the missing-record case.

## Failure and recovery

A conflict stops autosave. Preserve unsaved text and reopen the current draft before merging. Cancelling a timer cannot recall an already sent request.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [stale draft edits and deletion cannot overwrite a newer autosave](../../backend/tests/Feature/JobApplicationDraftApiTest.php#L75).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationDraftApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Submitting once](submission.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Career profile snapshots](career-profile.md) · Next · [Review and screening questions](screening.md)
