# Internal offer approval

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Does an approved draft mean the candidate has accepted?

A recruiter can send proposed terms to the workspace owner for review. The internal decision belongs to the hiring team.

```mermaid
flowchart TD
    A["Draft terms"] --> B["Owner review"]
    B --> C["Approve terms"]
    B --> D["Return for changes"]
```

## Follow the implementation

[EloquentOfferApprovals.php · L21–24](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentOfferApprovals.php#L21-L24)

```php
            if ($app->status !== 'shortlisted') {
                throw new \DomainException('Only shortlisted candidates can receive an offer.');
            }
            $current = $this->latest($application);
```

The repository requires a shortlisted candidate before drafting.

[EloquentOfferApprovals.php · L39–45](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentOfferApprovals.php#L39-L45)

```php
            $next = $approve ? 'approved' : 'returned';
            if ($row && $row->status === $next) {
                return;
            }
            if (! $row || $row->status !== 'pending') {
                throw new \DomainException('The review is no longer pending.');
            }
```

Resolution distinguishes approved and returned states. Repeating the same decision has a separate path from trying to change a resolved review.

## Failure and recovery

A stale decision can be refused. Reload the latest approval and check candidate-facing offer history separately. Only a candidate decision can complete the hire.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [offer approval is owner only, replay safe and initializes role owned tasks exactly once](../../backend/tests/Feature/RecruitingWorkflowApiTest.php#L58).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingWorkflowApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Offer extensions](extensions.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Interview scorecards](scorecards.md) · Next · [Offer deadlines](offer-expiry.md)
