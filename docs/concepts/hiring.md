# Offer acceptance and capacity

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## What if two candidates accept the last opening?

An offer decision and the remaining capacity must agree. Acceptance can consume the final place, while declining leaves the application stage unchanged.

```mermaid
flowchart TD
    A["Accept offer"] --> B["Lock and check opening"]
    B --> C["Hire and initialize tasks"]
    B --> D["Refuse unavailable opening"]
```

## Follow the implementation

[LaravelJobApplicationTransaction.php · L13–20](../../backend/app/Infrastructure/Transactions/LaravelJobApplicationTransaction.php#L13-L20)

```php
        return DB::transaction(function () use ($applicationId, $operation, $lockListing): mixed {
            $application = DB::table('job_applications')->lockForUpdate()->find($applicationId, ['id', 'job_listing_id']);
            if ($lockListing && $application !== null) {
                DB::table('job_listings')->lockForUpdate()->find($application->job_listing_id, ['id']);
            }

            return $operation();
        }, attempts: 3);
```

The transaction locks the application and optionally its listing. Laravel can attempt the transaction three times on eligible concurrency errors.

[RespondToJobOffer.php · L43–52](../../backend/app/Application/JobApplications/UseCases/RespondToJobOffer.php#L43-L52)

```php
            $listing = $accepted ? $this->jobListings->findById($application->jobListingId) : null;
            $listing?->ensureHiringOpening();

            $updated = $this->applications->save($decision);
            if ($listing !== null) {
                $this->checklist->initialize($applicationId, $offerId, $listing->employerId, $now);
            }
            if ($listing !== null && $listing->status !== JobListingStatus::Closed && $listing->hiringTarget === $listing->hiredCount + 1) {
                $this->jobListings->save($listing->close($now));
            }
```

Acceptance requests the listing lock, checks capacity, saves the decision and creates tasks. Reaching the hiring target closes an open listing.

## Failure and recovery

A failed capacity check stops the write. An identical recorded response returns early. After a lost reply reload the decision. SQLite exercises rules but cannot demonstrate MySQL lock timing.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [accepting the last opening closes the listing and protects it from extra hires](../../backend/tests/Feature/JobOffersApiTest.php#L15).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobOffersApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Hiring conversion cohorts](hiring-funnel.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Offer extensions](extensions.md) · Next · [Onboarding checklists](onboarding.md)
