# Application deadline days

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Does a deadline of Friday include Friday evening?

A calendar deadline includes the full day in Thailand. A background close and the public visibility check serve different purposes.

```mermaid
flowchart TD
    A["Read Bangkok date"] --> B["Compare calendar days"]
    B --> C["Include the deadline day"]
    B --> D["Exclude earlier deadlines"]
```

## Follow the implementation

[JobListingDeadline.php · L11–16](<../../backend/app/Domain/JobListings/ValueObjects/JobListingDeadline.php#L11-L16>)

```php
    public const string TIME_ZONE = 'Asia/Bangkok';

    public static function today(DateTimeInterface $instant): string
    {
        return DateTimeImmutable::createFromInterface($instant)->setTimezone(new DateTimeZone(self::TIME_ZONE))->format('Y-m-d');
    }
```

The domain translates an instant into the Bangkok calendar date before comparison.

[JobListingDeadline.php · L18–21](<../../backend/app/Domain/JobListings/ValueObjects/JobListingDeadline.php#L18-L21>)

```php
    public static function passed(?string $deadline, DateTimeInterface $instant): bool
    {
        return $deadline !== null && $deadline < self::today($instant);
    }
```

A non-null deadline passes only when it is earlier than today. Equality leaves the application window open.

## Failure and recovery

An open browser tab can outlive midnight. Refresh the listing before retrying. A missing deadline alone imposes no cutoff, though other visibility rules apply.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [applications close at midnight in Thailand and an employer can extend an open deadline](../../backend/tests/Feature/JobListingsApiTest.php#L74).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobListingsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Filtered search and pages](search.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Listing visibility](publication.md) · Next · [New recruiting rounds](recruiting-rounds.md)
