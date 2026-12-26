# Offer extensions

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Does asking for more time change the expiry immediately?

Mali requests more time before deciding. Her requested date is a proposal until the employer approves it.

```mermaid
flowchart TD
    A["Extension requested"] --> B["Employer decision"]
    B --> C["Replace expiry on approval"]
    B --> D["Keep expiry on decline"]
```

## Follow the implementation

[OfferExtensions.php · L70–77](<../../backend/app/Infrastructure/Persistence/Eloquent/OfferExtensions.php#L70-L77>)

```php
            ->where($candidate ? 'a.applicant_id' : 'j.employer_id', $account)->select('a.id')->lockForUpdate()->first();
        if ($application === null) {
            return null;
        }
        $row = DB::table('job_offers')->where('offer_key', $offer)->lockForUpdate()->first();
        if ($row->status !== 'pending' || ! $row->expires_at || ! CarbonImmutable::parse($row->expires_at, 'UTC')->gt(CarbonImmutable::now('UTC'))) {
            throw new DomainException('The offer is no longer pending.');
        }
```

The operation checks the participant and locks the current record. The offer still needs a future deadline and pending status.

[OfferExtensions.php · L56–61](<../../backend/app/Infrastructure/Persistence/Eloquent/OfferExtensions.php#L56-L61>)

```php
            if ($row->extension_status !== 'requested') {
                throw new DomainException('No extension is waiting for a decision.');
            }
            $changes = ['extension_status' => $decision] + ($decision === 'approved' ? ['expires_at' => $row->requested_until] : []);

            return $this->save($row, $offer, $changes, CarbonImmutable::parse($row->requested_until, 'UTC'));
```

The employer resolves an outstanding request. Only the approved branch replaces expires_at with the requested date.

## Failure and recovery

Declining an extension leaves the old deadline in force. Refresh the actual offer before relying on extra time.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [only participants can compare and extend an offer, resetting reminders](../../backend/tests/Feature/BatchFTest.php#L39).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchFTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Onboarding checklists](onboarding.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Offer deadlines](offer-expiry.md) · Next · [Offer acceptance and capacity](hiring.md)
