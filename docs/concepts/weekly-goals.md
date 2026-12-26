# Weekly goals

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Which week gets credit for a Sunday night application?

Mali compares four weeks of activity. Her reporting calendar starts on Monday in Bangkok even though stored times use UTC.

```mermaid
flowchart TD
    A["Read UTC event"] --> B["Convert to Bangkok week"]
    B --> C["Count inside window"]
    B --> D["Exclude older event"]
```

## Follow the implementation

[CandidateProgress.php · L14–18](../../backend/app/Infrastructure/Persistence/Eloquent/CandidateProgress.php#L14-L18)

```php
        $monday = CarbonImmutable::now('Asia/Bangkok')->startOfWeek(1);
        $weeks = [];
        for ($i = 0; $i < 4; $i++) {
            $week = $monday->subWeeks($i);
            $weeks[] = ['week' => $week->toDateString(), 'applications' => 0, 'interviews' => 0, 'offers' => 0];
```

The operation prepares weekly buckets for applications, interviews and offers.

[CandidateProgress.php · L23–26](../../backend/app/Infrastructure/Persistence/Eloquent/CandidateProgress.php#L23-L26)

```php
            $query->where($column, '>=', $monday->subWeeks(3)->utc())->where($column, '<', $monday->addWeek()->utc());
            foreach ($query->select($column)->cursor() as $row) {
                $date = CarbonImmutable::parse($row->$column, 'UTC')->setTimezone('Asia/Bangkok')->startOfWeek(1);
                $weeks[(int) $date->diffInWeeks($monday)][$name]++;
```

It filters the four-week UTC interval and converts each event back to a Bangkok week before counting it.

## Failure and recovery

An opt-in summary covers the prior week. Comparing raw UTC dates near midnight can give a different answer. Check the scheduler if the summary is late.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [personal weekly goals use four Bangkok weeks and send one opt-in summary](../../backend/tests/Feature/BatchFTest.php#L62).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchFTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Draft autosave](drafts.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Saved search digests](digests.md) · Next · [Career profile snapshots](career-profile.md)
