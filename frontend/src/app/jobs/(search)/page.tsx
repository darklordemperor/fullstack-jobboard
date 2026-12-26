import { correctedKeywordNote, jobPageNumber, jobResultCount, jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import type { Metadata } from "next";
import Link from "next/link";
import { searchPublicJobs } from "@/features/jobs/composition/publicJobDependencies";
import { publicationWindows, type JobSearchResult } from "@/features/jobs/domain/entities/JobListing";
import { JobListingCard } from "@/features/jobs/presentation/components/JobListingCard";
import { JobSearchFilterPanel } from "@/features/jobs/presentation/components/JobSearchFilterPanel";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";
import { publicJobSearchHref, readPublicJobSearch } from "@/features/jobs/presentation/publicJobSearch";

export const metadata: Metadata = {
  title: "Browse jobs | JobBoard",
  description: "Search open roles by location, employment type, category, and salary.",
};

const fieldClass = "h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 focus:ring-2 focus:ring-emerald-600";
const pageLinkClass = "rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";

export default async function PublicJobsPage({ searchParams }: PageProps<"/jobs">) {
  const language = await readJobSearchLanguageCookie();
  const filters = readPublicJobSearch(await searchParams);
  const invalidSalary=filters.salaryFloor != null && filters.salaryCap != null && filters.salaryFloor > filters.salaryCap;
  let result: JobSearchResult;

  try {
    result = await searchPublicJobs.execute(invalidSalary ? {...filters,salaryFloor:undefined,salaryCap:undefined}:filters);
  } catch {
    return (
      <main className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8">
        <h1 className="text-3xl font-bold">{jobSearchText(language, "Job listings are unavailable")}</h1>
        <p className="mt-3 text-slate-600">{jobSearchText(language, "Please try again in a moment.")}</p>
        <a href={publicJobSearchHref(filters, filters.page)} className="mt-5 inline-flex rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white">
          {jobSearchText(language, "Try again")}
        </a>
      </main>
    );
  }

  const { facets, items, pagination } = result;
  const locations = filters.location && !facets.locations.includes(filters.location)
    ? [filters.location, ...facets.locations] : facets.locations;
  const categories = filters.category && !facets.categories.includes(filters.category)
    ? [filters.category, ...facets.categories] : facets.categories;
  const previousPage = Math.min(filters.page - 1, pagination.lastPage);

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8">
      <header className="mb-7">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{jobSearchText(language, "Browse jobs")}</h1>
        <p className="mt-2 text-slate-600">{jobSearchText(language, "Explore open roles and share the ones you find.")}</p>
        <Link href="/jobs/salaries" className="mt-2 inline-block text-sm font-semibold text-emerald-700 hover:underline">{jobSearchText(language, "Salary information")}</Link>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <JobSearchFilterPanel language={language} filters={filters}>
          <form action="/jobs" method="get" aria-label={jobSearchText(language, "Job search filters")} className="grid gap-4">
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Search jobs")}
              <input className={fieldClass} type="search" name="keyword" maxLength={100} defaultValue={filters.keyword} placeholder={jobSearchText(language, "Title, employer, or category")} />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Location")}
              <select className={fieldClass} name="location" defaultValue={filters.location ?? ""}>
                <option value="">{jobSearchText(language, "All locations")}</option>
                {locations.map((location) => <option key={location}>{location}</option>)}
              </select>
            </label>
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="mb-2 text-sm font-semibold">{jobSearchText(language, "Employment type")}</legend>
              {facets.employmentTypes.map((type) => (
                <label key={type} className="flex min-h-8 items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="employmentType" value={type} defaultChecked={filters.employmentTypes.includes(type)} className="accent-emerald-700" />
                  {jobSearchText(language, employmentTypeLabels[type])}
                </label>
              ))}
            </fieldset>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Category")}
              <select className={fieldClass} name="category" defaultValue={filters.category ?? ""}>
                <option value="">{jobSearchText(language, "All categories")}</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Salary ceiling (THB / month)")}
              <input className={fieldClass} type="number" name="salaryCap" min={0} max={10_000_000} defaultValue={filters.salaryCap} />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Desired minimum salary (THB / month)")}
              <input className={fieldClass} type="number" name="salaryFloor" min={0} max={10_000_000} defaultValue={filters.salaryFloor} />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Date posted")}
              <select className={fieldClass} name="postedWithinDays" defaultValue={filters.postedWithinDays ?? ""}>
                <option value="">{jobSearchText(language, "Any time")}</option>
                {publicationWindows.map((days) => <option key={days} value={days}>{jobSearchText(language, `Last ${days} days`)}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Application deadline")}
              <select className={fieldClass} name="closingWithinDays" defaultValue={filters.closingWithinDays ?? ""}>
                <option value="">{jobSearchText(language, "Any time")}</option>
                {([3, 7, 14] as const).map((days) => <option key={days} value={days}>{jobSearchText(language, `Next ${days} days`)}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Work mode")}
              <select className={fieldClass} name="workMode" defaultValue={filters.workMode ?? ""}>
                <option value="">{jobSearchText(language, "Any work mode")}</option>
                <option value="onsite">{jobSearchText(language, "On-site")}</option>
                <option value="hybrid">{jobSearchText(language, "Hybrid")}</option>
                <option value="remote">{jobSearchText(language, "Remote")}</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              {jobSearchText(language, "Sort by")}
              <select className={fieldClass} name="sort" defaultValue={filters.sort}>
                <option value="newest">{jobSearchText(language, "Newest first")}</option>
                <option value="salary_desc">{jobSearchText(language, "Highest salary")}</option>
                <option value="closing_soon">{jobSearchText(language, "Closing soon")}</option>
                <option value="relevance">{jobSearchText(language, "Best match")}</option>
              </select>
            </label>
            {invalidSalary && <p role="alert" className="text-red-700">{jobSearchText(language,"Minimum salary cannot exceed the salary ceiling.")}</p>}
            <button type="submit" className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">{jobSearchText(language, "Apply filters")}</button>
            <button type="submit" formAction="/jobseeker/browse" name="saveSearch" value="1" className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50">{jobSearchText(language, "Save this search")}</button>
            <Link href="/jobs" className="text-center text-sm font-semibold text-emerald-700 hover:underline">{jobSearchText(language, "Clear filters")}</Link>
          </form>
        </JobSearchFilterPanel>

        <section hidden={invalidSalary} aria-labelledby="public-job-results" className="min-w-0 space-y-4">
          <h2 id="public-job-results" className="text-lg font-bold">{jobResultCount(language, pagination.total)}</h2>
          {result.correctedKeyword && <p className="text-sm text-slate-700">{correctedKeywordNote(language, filters.keyword ?? "", result.correctedKeyword)}</p>}
          {items.map((job) => <JobListingCard language={language} key={job.id} job={job} href={`/jobs/${job.id}?source=search`} />)}
          {items.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
              {pagination.total === 0 ? jobSearchText(language, "No jobs match these filters.") : jobSearchText(language, "There are no listings on this page.")}
            </p>
          )}
          {(previousPage >= 1 || filters.page < pagination.lastPage) && (
            <nav aria-label={jobSearchText(language, "Job listing pages")} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
              {previousPage >= 1 && <Link href={publicJobSearchHref(filters, previousPage)} className={pageLinkClass}>{jobSearchText(language, "Previous")}</Link>}
              <span className="text-sm text-slate-600">{jobPageNumber(language, pagination.currentPage, pagination.lastPage)}</span>
              {filters.page < pagination.lastPage && <Link href={publicJobSearchHref(filters, filters.page + 1)} className={pageLinkClass}>{jobSearchText(language, "Next")}</Link>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
