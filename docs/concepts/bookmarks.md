# Saved jobs

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Does bookmarking a listing apply for it?

Mali wants a shortlist of her own before deciding where to apply. A bookmark connects her user ID to a listing.

```mermaid
flowchart TD
    A["Choose bookmark"] --> B["Match user and job"]
    B --> C["Reuse existing pair"]
    B --> D["Create new pair"]
```

## Follow the implementation

[EloquentSavedJobListingRepository.php · L26–32](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobListingRepository.php#L26-L32)

```php
    public function save(int $userId, int $jobListingId): void
    {
        SavedJobListing::query()->firstOrCreate([
            'user_id' => $userId,
            'job_listing_id' => $jobListingId,
        ]);
    }
```

Saving finds or creates the pair, so an existing bookmark can be reused.

[EloquentSavedJobListingRepository.php · L34–40](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobListingRepository.php#L34-L40)

```php
    public function remove(int $userId, int $jobListingId): void
    {
        SavedJobListing::query()
            ->where('user_id', $userId)
            ->where('job_listing_id', $jobListingId)
            ->delete();
    }
```

Removal scopes the deletion to the same two IDs. Applications live in a different table.

## Failure and recovery

A bookmark cannot reserve an opening. Recheck availability before preparing a submission. Removing a bookmark leaves the hiring process alone.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [jobseeker can list save and remove published job listings while non-jobseekers and non-published listings are rejected](../../backend/tests/Feature/JobListingsApiTest.php#L391).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobListingsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Weekly goals](weekly-goals.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Personalized suggestions](recommendations.md) · Next · [Saved search digests](digests.md)
