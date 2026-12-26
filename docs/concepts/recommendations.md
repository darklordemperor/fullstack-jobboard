# Personalized suggestions

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## What does a first-time visitor to recommendations see?

Mali has little activity. Suggestions start with eligible jobs and remove listings she already applied to or dismissed.

```mermaid
flowchart TD
    A["Eligible openings"] --> B["Any matching signals"]
    B --> C["Rank candidates for display"]
    B --> D["Return newest eligible jobs"]
```

## Follow the implementation

[JobRecommendations.php · L23–25](../../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php#L23-L25)

```php
        $applied = DB::table('job_applications')->where('applicant_id', $user)->select('job_listing_id');
        $hidden = DB::table('dismissed_recommendations')->where('user_id', $user)->select('job_listing_id');
        $eligible = JobListing::query()->acceptingApplications()->whereNotIn('id', $applied)->whereNotIn('id', $hidden);
```

The candidate-specific exclusions reduce the pool before ranking.

[JobRecommendations.php · L53–56](../../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php#L53-L56)

```php
        $best = [];
        if (! array_filter($signals)) {
            return $eligible->latest('published_at')->orderByDesc('id')->limit(10)->pluck('id')->map(fn ($id) => ['id' => $id, 'score' => 0, 'reasons' => []])->all();
        }
```

With no usable signals the fallback takes up to ten recent listings and assigns zero score and no reasons.

## Failure and recovery

Few eligible jobs mean fewer suggestions. A zero here describes missing ranking signals and says nothing about hiring likelihood.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [recommendations retain literal punctuation, unicode case pairs and zero-score ties](../../backend/tests/Feature/BatchETest.php#L101).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=BatchETest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Saved search digests](digests.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Public job links](sitemap.md) · Next · [Saved jobs](bookmarks.md)
