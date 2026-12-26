# Testing simultaneous acceptances

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## How can a reviewer prove that only one candidate gets the last place?

A sequential test cannot exercise two waiting writers. The MySQL integration suite deliberately coordinates competing API requests for the same listing.

```mermaid
flowchart TD
    A["Two acceptances"] --> B["Serialize on one listing"]
    B --> C["One hire and closure"]
    B --> D["Other receives 422"]
```

## Follow the implementation

[JobWorkflowConcurrencyTest.php · L249–251](<../../backend/tests/Integration/JobWorkflowConcurrencyTest.php#L249-L251>)

```php
test('only one applicant can claim the last hiring slot and the listing closes', function () {
    $listing = JobListing::factory()->published()->create(['hiring_target' => 1]);
    $applications = JobApplication::factory()->for($listing)->status(JobApplicationStatus::Shortlisted)->count(2)->create();
```

The fixture creates a target of one and two shortlisted applicants. Each receives an offer before the competing requests run.

[JobWorkflowConcurrencyTest.php · L273–280](<../../backend/tests/Integration/JobWorkflowConcurrencyTest.php#L273-L280>)

```php
    expect($first['status'])->toBe($firstHired ? 200 : 422)
        ->and($second['status'])->toBe($firstHired ? 422 : 200)
        ->and($rejection['body']['errors']['offer'])->toContain('All openings for this job have been filled.')
        ->and($hired->status)->toBe(JobApplicationStatus::Hired)
        ->and($hired->latestOffer->status)->toBe(JobOfferStatus::Accepted)
        ->and($other->status)->toBe(JobApplicationStatus::Shortlisted)
        ->and($other->latestOffer->status)->toBe(JobOfferStatus::Pending)
        ->and($listing->refresh()->status)->toBe(JobListingStatus::Closed);
```

The assertions permit either winner. They require one success and one 422, a hired winner, a shortlisted competitor with a pending offer and a closed listing.

## Failure and recovery

A pending offer alone cannot guarantee capacity. These assertions apply to the coordinated MySQL scenario and cannot establish fairness under sustained load.

## What to check

Inspect the MySQL concurrency instructions in the root README. Use only that isolated overlay with a fresh project name. Expect the last-opening test to pass regardless of which request wins.

Related · [Automated accessibility checks](accessibility.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Database test isolation](isolated-tests.md) · Next · [Browser test boundaries](browser-tests.md)
