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

[EloquentCareerProfileRepository.php · L18–25](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCareerProfileRepository.php#L18-L25>)

```php
    public function save(int $jobseekerId, CareerProfile $profile): void
    {
        DB::table('career_profiles')->upsert([
            'jobseeker_id' => $jobseekerId,
            'details' => json_encode($profile->toArray(), JSON_THROW_ON_ERROR),
            'search_text' => $profile->searchText(),
        ], ['jobseeker_id'], ['details', 'search_text']);
    }
```

An upsert inserts or updates JSON details keyed by jobseeker, together with the text that the People search reads. This operation changes her reusable profile.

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

Creation stores the selected career information and screening responses on the application itself. Missing career information can remain null.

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
