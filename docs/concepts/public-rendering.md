# Server-rendered job pages

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## What happens when Mali follows a shared link?

A direct link must work before the visitor has signed in. The App Router prepares public content on the server using route inputs and a language cookie.

```mermaid
flowchart TD
    A["Public link"] --> B["Resolve listing ID"]
    B --> C["Render job and metadata"]
    B --> D["Show readable 404"]
```

## Follow the implementation

[page.tsx · L20–27](<../../frontend/src/app/jobs/(search)/page.tsx#L20-L27>)

```tsx
export default async function PublicJobsPage({ searchParams }: PageProps<"/jobs">) {
  const language = await readJobSearchLanguageCookie();
  const filters = readPublicJobSearch(await searchParams);
  const invalidSalary=filters.salaryFloor != null && filters.salaryCap != null && filters.salaryFloor > filters.salaryCap;
  let result: JobSearchResult;

  try {
    result = await searchPublicJobs.execute(invalidSalary ? {...filters,salaryFloor:undefined,salaryCap:undefined}:filters);
```

The search page awaits query parameters before fetching jobs. An inverted salary range is removed from this request so the remaining filters still work.

[getListing.ts · L5–12](<../../frontend/src/app/jobs/[id]/getListing.ts#L5-L12>)

```tsx
export const getListing = cache(async (id: string) => {
  const jobId = /^\d+$/.test(id) ? Number(id) : Number.NaN;
  if (!Number.isSafeInteger(jobId) || jobId < 1) notFound();

  const listing = await getPublicJobListing(jobId);
  if (!listing) notFound();
  return listing;
});
```

The detail route wraps its lookup in React cache. Metadata and page content use the same lookup. An invalid or missing ID selects the not-found route.

## Failure and recovery

The search page offers Try again on a failed fetch. A missing listing calls for a return to search. Shared rendering work does not guarantee a persistent catalog cache.

## What to check

Read frontend/e2e/public-catalog.spec.ts and compare the missing-listing assertion with getListing. Expect a readable 404. Try a known published listing on the local demo to compare the title and canonical URL.

Related · [Personalized suggestions](recommendations.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Search timing and stale responses](search-timing.md) · Next · [Public job links](sitemap.md)
