# New recruiting rounds

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## How can Mali apply again when the same job reopens?

A new round creates another listing ID while preserving the previous round and applications. The unique application rule applies separately to each listing.

```mermaid
flowchart TD
    A["Closed or expired source"] --> B["Find successor"]
    B --> C["Return existing round"]
    B --> D["Create linked draft"]
```

## Follow the implementation

[StartRecruitingRound.php · L24–29](<../../backend/app/Application/JobListings/UseCases/StartRecruitingRound.php#L24-L29>)

```php
        return $this->listings->withLock($id, function () use ($id, $employer, $deadline): int {
            $listing = $this->getListing->execute($id, $employer);
            if ($listing->moderationHidden || $listing->status === JobListingStatus::Draft ||
                ($listing->status !== JobListingStatus::Closed && ! JobListingDeadline::passed($listing->applicationDeadline, $this->clock->now()))) {
                throw new DomainException('Only a closed or expired listing can start a new recruiting round.');
            }
```

The owner operation locks the source. Drafts, hidden listings and current openings cannot start a successor here.

[StartRecruitingRound.php · L31–39](<../../backend/app/Application/JobListings/UseCases/StartRecruitingRound.php#L31-L39>)

```php
            $existing = $this->rounds->successor($id);
            if ($existing !== null) {
                return $existing;
            }

            $draft = $this->duplicate->execute($id, $employer, $deadline);
            $this->rounds->link($id, $draft->id);

            return $draft->id;
```

An existing successor is returned on a repeat. Otherwise the operation duplicates the source and links the new draft to the earlier listing.

## Failure and recovery

The successor needs publication before it can receive applications. Review its deadline instead of editing an expired opening.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [opening a new recruiting round preserves prior applications and is idempotent](../../backend/tests/Feature/RecruitingBacklogApiTest.php#L34).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingBacklogApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Server-rendered job pages](public-rendering.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Application deadline days](deadlines.md) · Next · [Filtered search and pages](search.md)
