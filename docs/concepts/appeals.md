# Moderation appeals

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## Can an employer dispute a hidden listing?

The review decision provides the context for an appeal. An employer can see decisions on their own listings and an administrator can review unresolved appeals.

```mermaid
flowchart TD
    A["Review decision"] --> B["Identify viewer"]
    B --> C["Owner sees listing decisions"]
    B --> D["Admin sees unresolved appeals"]
```

## Follow the implementation

[EloquentModerationAppeals.php · L16–20](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentModerationAppeals.php#L16-L20)

```php
    private function decisions(): Builder
    {
        return DB::table('job_listing_review_actions as d')->join('job_listing_reports as r', 'r.id', '=', 'd.job_listing_report_id')
            ->join('job_listings as j', 'j.id', '=', 'r.job_listing_id')->whereIn('d.action', ['hide', 'request_changes']);
    }
```

The repository links review actions to reports and listings and selects hide or request_changes decisions.

[EloquentModerationAppeals.php · L24–30](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentModerationAppeals.php#L24-L30)

```php
        $query = $this->decisions()->leftJoin('moderation_appeals as a', 'a.decision_id', '=', 'd.id');
        if ($owner !== null) {
            $query->where('j.employer_id', $owner);
        } else {
            $query->whereNotNull('a.id')->whereNull('a.resolved_at');
        }
        $results = $query->orderByDesc('d.id')->paginate(20, ['d.id', 'r.id as reportId', 'j.title', 'd.action', 'd.employer_feedback as feedback', 'a.statement', 'a.outcome', 'a.resolution'], page: $page);
```

The employer view scopes by owner. The administrator queue requires a filed appeal without a resolution and pages twenty records at a time.

## Failure and recovery

A missing decision might belong to another workspace or be resolved already. Filing an appeal alone does not establish current listing visibility.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [employer appeals are scoped to a decision and admin resolution is audited once](../../backend/tests/Feature/RecruitingWorkflowApiTest.php#L147).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingWorkflowApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Invitation pagination](invitation-cursors.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Account changes and audit history](audit.md) · Next · [Bounded list queries](eager-loading.md)
