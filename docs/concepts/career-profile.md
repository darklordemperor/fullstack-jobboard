# Career profile snapshots

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Will editing a profile change what a previous employer sees?

Mali updates her experience after she has applied. Her reusable profile and the selected details she shared with a particular listing are stored separately.

```mermaid
flowchart TD
    A["Review profile fields"] --> B["Choose what to share"]
    B --> C["Save selected snapshot"]
    B --> D["Omit career data"]
```

## Follow the implementation

[EloquentCareerProfileRepository.php · L29–39](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCareerProfileRepository.php#L29-L39>)

```php
    public function change(int $jobseekerId, Closure $change): OnlineResume
    {
        return DB::transaction(function () use ($jobseekerId, $change): OnlineResume {
            // The profile may not exist yet, so its owner's row keeps two changes apart.
            DB::table('users')->where('id', $jobseekerId)->lockForUpdate()->first(['id']);
            $resume = $change($this->resume($jobseekerId));
            $this->write($jobseekerId, $resume);

            return $resume;
        }, 3);
    }
```

Each pop-up window on the resume page saves one section. The change runs inside a transaction that locks the owner's row, so two windows cannot overwrite each other's section. This operation changes her reusable profile.

When Mali applies, the browser sends only the names of the sections she ticked. [StoreJobApplicationRequest.php](../../backend/app/Http/Requests/Api/JobApplications/StoreJobApplicationRequest.php) reads their contents from her saved resume. Her phone number, LINE ID and expected salary are sent only when she ticks them.

[EloquentJobApplicationRepository.php · L58–64](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php#L58-L64>)

```php
            $model = JobApplicationModel::query()->firstOrCreate([
                'job_listing_id' => $jobListingId,
                'applicant_id' => $applicantId,
            ], [
                'cover_letter' => $coverLetter,
                'career_profile' => $careerProfile?->toArray(),
                'screening_responses' => $screeningResponses,
```

Creation stores a copy of the selected career information and screening responses on the application itself. Missing career information can remain null.

## Failure and recovery

Correct the reusable profile before applying again. A correction does not rewrite the previous snapshot. Review what was actually shared on the submitted application.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [career profiles are private and the application preserves only the selected career information](../../backend/tests/Feature/CareerProfilesApiTest.php#L7).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=CareerProfilesApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Review and screening questions](screening.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Weekly goals](weekly-goals.md) · Next · [Draft autosave](drafts.md)
