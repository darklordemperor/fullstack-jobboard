# Offer deadlines

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can a candidate accept an offer left open in an old tab?

A shortlist can lead to a time-limited offer. The deadline belongs to that offer and can differ from the job’s application deadline.

```mermaid
flowchart TD
    A["Pending offer"] --> B["Evaluate deadline"]
    B --> C["Still pending before cutoff"]
    B --> D["Expired at cutoff"]
```

## Follow the implementation

[JobApplication.php · L109–112](../../backend/app/Domain/JobApplications/Entities/JobApplication.php#L109-L112)

```php
        $expiresAt ??= $at->modify('+7 days');
        if ($expiresAt <= $at) {
            throw new DomainException('The response deadline must be in the future.');
        }
```

Without a supplied expiry the domain chooses seven days. It rejects a deadline that has already arrived.

[JobOffer.php · L24–30](../../backend/app/Domain/JobApplications/ValueObjects/JobOffer.php#L24-L30)

```php
    public function at(DateTimeImmutable $at): self
    {
        if ($this->status === JobOfferStatus::Pending && $this->expiresAt !== null && $this->expiresAt <= $at) {
            return $this->resolve(JobOfferStatus::Expired, $this->expiresAt);
        }

        return $this;
```

A pending offer evaluated at or after the deadline resolves as expired at the deadline itself.

## Failure and recovery

A stale page may still display a button. Refresh the current offer and ask the employer about next steps. The time calculation alone does not establish a scheduled database update.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the deadline is normalized and locks both responses at the exact expiry instant](../../backend/tests/Feature/JobOffersApiTest.php#L113).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobOffersApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Offer acceptance and capacity](hiring.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Internal offer approval](offer-review.md) · Next · [Offer extensions](extensions.md)
