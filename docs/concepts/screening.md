# Review and screening questions

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Can an employer change questions while a candidate is writing?

Mali reviews her answers before applying. The review captures what she intended to send, including any career information she selected.

```mermaid
flowchart TD
    A["Review answers"] --> B["Validate current version"]
    B --> C["Snapshot complete answers"]
    B --> D["Refresh changed questions"]
```

## Follow the implementation

[JobApplicationForm.tsx · L307–313](../../frontend/src/features/applications/presentation/components/JobApplicationForm.tsx#L307-L313)

```tsx
      setReview({
        ...values,
        ...(hasCareerInformation(selectedCareer) ? { careerProfile: withCurrentSections(selectedCareer, careerProfile) } : {}),
        ...screeningInput,
      });
      return;
    }
```

The first submission prepares the review and returns without posting the final application.

[SubmitJobApplication.php · L42–45](../../backend/app/Application/JobApplications/UseCases/SubmitJobApplication.php#L42-L45)

```php
            [$application, $unusedDraftResume] = $this->jobListings->withLock($data->jobListingId, function () use ($data, $resume): array {
                $listing = $this->jobListings->findPublishedById($data->jobListingId) ?? throw new JobListingNotFound;
                $responses = $listing->screening()->snapshot($data->screening?->version, $data->screening?->answers ?? [], requireComplete: true);
                $draft = $this->drafts->find($data->jobListingId, $data->applicantId);
```

The locked read checks publication again and builds a complete snapshot from the current screening definition and submitted version.

## Failure and recovery

The controller maps changed questions to a 422 screeningVersion error. Refresh questions and review the answers again. The previous review cannot authorize new questions.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [question edits invalidate stale answers and submitted applications keep their original questions](../../backend/tests/Feature/ScreeningQuestionsApiTest.php#L6).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=ScreeningQuestionsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Resume ownership and cleanup](resume-storage.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Draft autosave](drafts.md) · Next · [Submitting once](submission.md)
