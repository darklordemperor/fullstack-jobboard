# Filtered search and pages

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## How does a location choice change the jobs Mali sees?

Mali narrows results to a location and pay range. The browser passes filters as query parameters and Laravel builds a page of eligible jobs.

```mermaid
flowchart TD
    A["GET job listings"] --> B["Filter and order"]
    B --> C["Return matching page"]
    B --> D["Return empty page"]
```

## Follow the implementation

[LaravelJobRepository.ts · L42–49](../../frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts#L42-L49)

```ts
  async search(filters: JobSearchFilters): Promise<JobSearchResult> {
    const params: JobSearchQuery = {
      keyword: filters.keyword,
      location: filters.location,
      employmentTypes: filters.employmentTypes,
      ...(filters.workMode && { workMode: filters.workMode }),
      salaryCap: filters.salaryCap,
      ...(filters.salaryFloor !== undefined && { salaryFloor: filters.salaryFloor }),
```

The generated query type constrains the names used by the adapter.

[EloquentJobListingRepository.php · L43–50](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php#L43-L50)

```php
        $this->orderPublished($query, $criteria);

        $paginator = $query->paginate(
            perPage: $criteria->perPage,
            columns: ['*'],
            pageName: 'page',
            page: $criteria->page,
        );
```

The repository orders matches before asking the database for a numbered page. The default publication order uses ID to settle ties.

## Failure and recovery

New postings can shift rows between page requests. Restart at page one after a filter change. A stable tie-breaker alone cannot freeze results.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [public search returns only published compact listings with filters and pagination](../../backend/tests/Feature/JobListingsApiTest.php#L203).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobListingsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Public job links](sitemap.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [New recruiting rounds](recruiting-rounds.md) · Next · [Search timing and stale responses](search-timing.md)
