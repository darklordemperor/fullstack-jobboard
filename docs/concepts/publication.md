# Listing visibility

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why can a published job disappear from results?

The owner publishes an opening. Publication is a stored status, while visibility also depends on the deadline, moderation and the employer account.

```mermaid
flowchart TD
    A["Owner publishes"] --> B["Check current eligibility"]
    B --> C["Show in search"]
    B --> D["Exclude from public reads"]
```

## Follow the implementation

[PublishJobListing.php · L18–27](../../backend/app/Application/JobListings/UseCases/PublishJobListing.php#L18-L27)

```php
        return $this->jobListings->withLock($id, function () use ($id, $employerId): JobListing {
            $jobListing = $this->ownedJobListing($id, $employerId);

            $published = $this->jobListings->save($jobListing->publish($this->clock->now()));
            if ($jobListing->publishedAt === null) {
                $this->announcer->announce($published);
            }

            return $published;
        });
```

The operation locks the listing, verifies ownership and saves the domain decision with the current time. The first publication also tells the followers of the company.

[JobListing.php · L71–78](../../backend/app/Models/JobListing.php#L71-L78)

```php
        $today = JobListingDeadline::today(Date::now('UTC'));
        $query->where('status', JobListingStatus::Published->value)
            ->where(fn (Builder $listing) => $listing->whereNull('application_deadline')
                ->orWhere('application_deadline', '>=', $today))
            ->whereNull('moderation_hidden_at')
            ->whereHas('employer', fn (Builder $employer) => $employer
                ->where('role', UserRole::Employer->value)
                ->whereNull('suspended_at'));
```

The read query includes the deadline day and excludes hidden listings and suspended employers. Expired listings can disappear before the scheduled close runs.

## Failure and recovery

An old bookmark can lead to an unavailable job. Check the Thailand date, owner and review state before assuming an indexing problem.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [suspended employers publications cannot be discovered, saved, or applied to until reactivated](../../backend/tests/Feature/JobListingsApiTest.php#L178).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobListingsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [New recruiting rounds](recruiting-rounds.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Reusable listing templates](listing-templates.md) · Next · [Application deadline days](deadlines.md)
