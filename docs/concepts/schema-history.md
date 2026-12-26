# Evolving offer storage

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## How can older applications retain an offer after a schema change?

An earlier schema stored an offer on the application. The later migration creates a separate history so multiple offers can belong to one application.

```mermaid
flowchart TD
    A["Old application offer"] --> B["Convert in groups"]
    B --> C["Store offer history"]
    B --> D["Rollback has one legacy field"]
```

## Follow the implementation

[2026_11_30_000100_create_job_offers_table.php · L15–22](../../backend/database/migrations/2026_11_30_000100_create_job_offers_table.php#L15-L22)

```php
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->string('offer_key', 32)->unique();
            $table->text('terms');
            $table->string('status', 16);
            $table->dateTime('sent_at', 6);
            $table->dateTime('resolved_at', 6)->nullable();
            $table->dateTime('expires_at', 6)->nullable();
            $table->index(['job_application_id', 'id']);
```

The child row points at its application and has a unique external key. The application and ID index supports per-application history.

[2026_11_30_000100_create_job_offers_table.php · L25–30](../../backend/database/migrations/2026_11_30_000100_create_job_offers_table.php#L25-L30)

```php
        DB::table('job_applications')->select('id', 'job_offer')->whereNotNull('job_offer')->chunkById(250, function ($applications): void {
            $offers = $applications->map(function ($application): array {
                $offer = json_decode($application->job_offer, true, flags: JSON_THROW_ON_ERROR);

                return [
                    'job_application_id' => $application->id,
```

Existing offers are read in groups of 250 for conversion. Rolling back into a single field cannot represent every historical offer.

## Failure and recovery

Treat rollback as a compatibility operation. Protect data separately and rehearse on disposable records. Successful empty migrations alone do not prove production history survives.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the offer migration preserves an existing offer without assigning a deadline](../../backend/tests/Feature/JobOffersApiTest.php#L187).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobOffersApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Mail delivery receipts](mail-receipts.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Concurrent cache misses](cache-rebuild.md) · Next · [Queued notifications](queue.md)
