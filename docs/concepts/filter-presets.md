# Recruiter filter presets

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Why did a saved view disappear after a team switch?

Dao saves a filter for a busy applicant list. The preset belongs to her, one workspace and one area of the interface.

```mermaid
flowchart TD
    A["Choose saved views"] --> B["Match user and area"]
    B --> C["Load scoped presets"]
    B --> D["Exclude other workspaces"]
```

## Follow the implementation

[RecruiterTools.php · L14–18](<../../backend/app/Infrastructure/Persistence/Eloquent/RecruiterTools.php#L14-L18>)

```php
    public function presets(int $owner, int $recruiter, string $area): Collection
    {
        return $this->presetRows($owner, $recruiter, $area)->orderBy('name')->get(['id', 'name', 'filters'])
            ->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'filters' => json_decode($r->filters, true)]);
    }
```

The list operation reads that scope, sorts by name and decodes the stored filter object.

[RecruiterTools.php · L21–27](<../../backend/app/Infrastructure/Persistence/Eloquent/RecruiterTools.php#L21-L27>)

```php
    public function createPreset(int $owner, int $recruiter, string $area, string $name, array $filters): bool
    {
        return DB::table('recruiter_filter_presets')->insertOrIgnore([
            'owner_id' => $owner, 'recruiter_id' => $recruiter, 'area' => $area,
            'name' => $name, 'filters' => json_encode($filters, JSON_THROW_ON_ERROR),
        ]) === 1;
    }
```

The insert records the same scope and encodes filter values. A duplicate can return false rather than overwrite another preset.

## Failure and recovery

Choose a different name or reopen the existing view. Returning to the original workspace and area should restore access to its presets.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [recruiter filters are private per workspace and area](../../backend/tests/Feature/RecruiterFiltersTest.php#L7).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruiterFiltersTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Workload redistribution](workload.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Conversation read position](messages.md) · Next · [Private recruiter tasks](follow-ups.md)
