# Public job links

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Will every opening appear in a search engine?

A visitor shares a listing. A sitemap advertises URLs for discovery, while the listing itself still has to accept applications when opened.

```mermaid
flowchart TD
    A["Request sitemap"] --> B["Read eligible IDs"]
    B --> C["Emit job URLs"]
    B --> D["Omit beyond limit"]
```

## Follow the implementation

[sitemap.ts · L5–10](../../frontend/src/app/sitemap.ts#L5-L10)

```ts
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await getPublicJobSitemapIds();
  return ["/jobs", "/jobs/salaries", ...ids.map((id) => `/jobs/${id}`)].map((path) => ({ url: publicJobUrl(path) }));
}
```

Next builds the jobs index, the salary page and detail URLs dynamically from IDs supplied by the public adapter.

[JobListingController.php · L26–29](../../backend/app/Http/Controllers/Api/JobListingController.php#L26-L29)

```php
    public function sitemap(JobListingRepository $listings): JsonResponse
    {
        return ApiResponse::success($listings->publishedIds(49_998));
    }
```

The API requests at most 49,998 listing IDs. A large catalog can exceed this single feed.

## Failure and recovery

Previously indexed jobs may be closed by the next visit. Publication here provides no guarantee of crawler timing or search rank.

## What to check

Compare the URL construction with publishedIds in EloquentJobListingRepository. Expect descending publication time and ID with a limit. Inspect /sitemap.xml on a running local demo.

Related · [Saved jobs](bookmarks.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Server-rendered job pages](public-rendering.md) · Next · [Personalized suggestions](recommendations.md)
