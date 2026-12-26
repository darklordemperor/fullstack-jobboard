# Interview scorecards

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## What if a rubric changes during scoring?

A rubric is the list of criteria used to assess an interview. A score belongs to a specific revision so old answers retain their meaning.

```mermaid
flowchart TD
    A["Submit score"] --> B["Check rubric and answer count"]
    B --> C["Store author score"]
    B --> D["Reject stale rubric"]
```

## Follow the implementation

[EloquentInterviewScorecards.php · L29–32](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php#L29-L32)

```php
        $current = DB::table('interview_rubrics')->where('job_listing_id', $listing)->latest('id')->value('criteria');
        if ($current === null || json_decode($current, true) !== $criteria) {
            DB::table('interview_rubrics')->insert(['job_listing_id' => $listing, 'criteria' => json_encode($criteria, JSON_THROW_ON_ERROR)]);
        }
```

Publishing stores the listing’s criteria as a new rubric record.

[EloquentInterviewScorecards.php · L38–42](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php#L38-L42)

```php
        $rubric = DB::table('interview_rubrics')->where('job_listing_id', $listing)->latest('id')->first();
        if (! $rubric || (int) $rubric->id !== $version || count(json_decode($rubric->criteria, true)) !== count($answers)) {
            return false;
        }
        $key = ['interview_id' => $interview, 'rubric_id' => $version, 'author_id' => $actor];
```

Scoring checks the active version and answer count before using the interview, rubric and author as a key.

## Failure and recovery

Reload criteria when an older form fails. Reconsider each score against the new questions before sending it again.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [private scorecards preserve rubric versions and historical reasons](../../backend/tests/Feature/RecruitingWorkflowApiTest.php#L44).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingWorkflowApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Offer deadlines](offer-expiry.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Calendar invitations](calendar.md) · Next · [Internal offer approval](offer-review.md)
