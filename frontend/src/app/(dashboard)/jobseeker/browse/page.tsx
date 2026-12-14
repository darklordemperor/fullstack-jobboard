"use client";

import { jobPageNumber, jobResultCount, jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import { searchJobs } from "@/features/jobs/composition/jobDependencies";
import {
  publicationWindows,
  type EmploymentType,
  type JobSearchResult,
} from "@/features/jobs/domain/entities/JobListing";
import { useSavedJobsStore } from "@/features/jobs/presentation/store/savedJobsStore";
import { JobListingCard } from "@/features/jobs/presentation/components/JobListingCard";
import { JobSearchFilterPanel } from "@/features/jobs/presentation/components/JobSearchFilterPanel";
import { SaveJobSearchForm } from "@/features/jobs/presentation/components/SaveJobSearchForm";
import { RecentViews } from "@/features/jobs/presentation/components/RecentViews";
import { BookmarkNotes } from "@/features/jobs/presentation/components/BookmarkNotes";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { CandidateCalendar } from "@/features/jobs/presentation/components/CandidateCalendar";
import { Recommendations } from "@/features/jobs/presentation/components/Recommendations";
import { SavedJobsComparison } from "@/features/jobs/presentation/components/SavedJobsComparison";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";
import { readPublicJobSearch } from "@/features/jobs/presentation/publicJobSearch";

const defaultEmploymentTypes = Object.keys(
  employmentTypeLabels,
) as EmploymentType[];

function LoadingCards() {
  const language = useJobSearchLanguage();
  return (
    <div aria-label={jobSearchText(language, "Loading job listings")} className="space-y-4">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex gap-4">
            <div className="size-14 rounded-lg bg-slate-200" />
            <div className="flex-1 space-y-3">
              <div className="h-5 w-2/3 rounded bg-slate-200" />
              <div className="h-4 w-1/3 rounded bg-slate-100" />
              <div className="h-10 rounded bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function BrowseJobsPage() {
  return (
    <Suspense fallback={<div className="p-8"><LoadingCards /></div>}>
      <BrowseJobsWithFilters />
    </Suspense>
  );
}

function BrowseJobsWithFilters() {
  const params = useSearchParams();
  const filters = readPublicJobSearch({
    ...Object.fromEntries(params),
    employmentType: params.getAll("employmentType"),
  });
  const searchIdentity = new URLSearchParams(params);
  searchIdentity.delete("sort");
  searchIdentity.delete("postedWithinDays");
  searchIdentity.delete("closingWithinDays");
  searchIdentity.delete("workMode");

  return (
    <BrowseJobs
      key={searchIdentity.toString()}
      initial={{ ...filters, salaryCap: searchIdentity.size ? filters.salaryCap : 200000 }}
      showSaveForm={params.get("saveSearch") === "1"}
    />
  );
}

function BrowseJobs({ initial, showSaveForm }: { initial: JobSearchFilters; showSaveForm: boolean }) {
  const accountId = useAuthStore(state => state.user?.id);
  const language = useJobSearchLanguage();
  const [keyword, setKeyword] = useState(initial.keyword ?? "");
  const [location, setLocation] = useState(initial.location ?? "");
  const [selectedEmploymentTypes, setSelectedEmploymentTypes] = useState<
    EmploymentType[]
  >(initial.employmentTypes);
  const [salaryCap, setSalaryCap] = useState(initial.salaryCap);
  const [salaryFloor, setSalaryFloor] = useState(initial.salaryFloor);
  const invalidSalary = salaryCap != null && salaryFloor != null && salaryFloor > salaryCap;
  const [category, setCategory] = useState(initial.category ?? "");
  const { sort, workMode, closingWithinDays, postedWithinDays } = initial;
  const [page, setPage] = useState(initial.page);
  const [result, setResult] = useState<JobSearchResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const savedJobIds = useSavedJobsStore((state) => state.savedJobIds);
  const [comparedJobs, setComparedJobs] = useState<number[]>([]);
  const comparedSavedJobs = comparedJobs.filter((id) => savedJobIds.includes(id));
  const pendingJobIds = useSavedJobsStore((state) => state.pendingJobIds);
  const loadSavedJobs = useSavedJobsStore((state) => state.loadSavedJobs);
  const toggleSavedJob = useSavedJobsStore((state) => state.toggleSavedJob);

  useEffect(() => {
    void loadSavedJobs();
  }, [loadSavedJobs]);

  useEffect(() => {
    let isCurrentRequest = true;

    const timeout = window.setTimeout(async () => {
      if (invalidSalary) { setIsLoading(false); setResult(null); setError(null); return; }
      setIsLoading(true);
      setError(null);

      try {
        const response = await searchJobs.execute({
          keyword,
          location,
          employmentTypes: selectedEmploymentTypes,
          salaryCap,
          salaryFloor,
          category,
          savedOnly: showSavedOnly || undefined,
          sort,
          workMode,
          closingWithinDays,
          postedWithinDays,
          page,
          perPage: 8,
        });

        if (isCurrentRequest) {
          setResult(response);
        }
      } catch {
        if (isCurrentRequest) {
          setError(
            "We could not load job listings. Check that the Laravel API is running and try again.",
          );
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoading(false);
        }
      }
    }, keyword.trim() ? 300 : 0);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeout);
    };
  }, [
    category,
    keyword,
    location,
    page,
    workMode,
    closingWithinDays,
    postedWithinDays,
    reloadToken,
    invalidSalary,
    salaryCap,
    salaryFloor,
    selectedEmploymentTypes,
    showSavedOnly,
    sort,
  ]);

  const employmentTypes =
    result?.facets.employmentTypes.length
      ? result.facets.employmentTypes
      : defaultEmploymentTypes;

  const resetPage = (): void => setPage(1);

  function updateSearchOption(field: "workMode" | "closingWithinDays" | "sort" | "postedWithinDays", value: string) {
    const url = new URL(window.location.href);
    if (value && value !== "newest") url.searchParams.set(field, value);
    else url.searchParams.delete(field);
    url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
    resetPage();
  }

  const toggleEmploymentType = (employmentType: EmploymentType): void => {
    resetPage();
    setSelectedEmploymentTypes((currentTypes) =>
      currentTypes.includes(employmentType)
        ? currentTypes.filter((currentType) => currentType !== employmentType)
        : [...currentTypes, employmentType],
    );
  };

  const visibleItems = (result?.items ?? []).filter(
    (job) => !showSavedOnly || savedJobIds.includes(job.id),
  );
  const locations = result?.facets.locations ?? [];
  const categories = result?.facets.categories ?? [];
  const searchFilters = {
    keyword: keyword.trim() || undefined,
    location: location || undefined,
    category: category || undefined,
    employmentTypes: selectedEmploymentTypes,
    salaryCap,
    salaryFloor,
    sort,
    workMode,
    closingWithinDays,
    postedWithinDays,
  };

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <section className="rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="grid gap-3 text-sm font-semibold text-slate-700 sm:grid-cols-4">
            <div>
              <span className="text-xl font-bold text-slate-950">
                {result?.pagination.total ?? "—"}
              </span>{" "}
              {jobSearchText(language, "live roles")}
            </div>
            <div>
              <span className="text-xl font-bold text-emerald-600">{jobSearchText(language, "Live")}</span>{" "}
              {jobSearchText(language, "Laravel API data")}
            </div>
            <div>
              <span className="text-xl font-bold text-slate-950">
                {result?.facets.locations.length ?? "—"}
              </span>{" "}
              {jobSearchText(language, "locations")}
            </div>
            <Link href="/jobseeker/applications" className="flex items-center text-emerald-700 hover:underline">
              {jobSearchText(language, "View my applications →")}
            </Link>
          </div>
        </section>

        <RecentViews />
        <BookmarkNotes key={`notes-${accountId}`} accountId={accountId}/>
        {accountId && <CandidateCalendar key={`calendar-${accountId}`} accountId={accountId} />}
        {!showSavedOnly && <Recommendations saved={savedJobIds} pending={pendingJobIds} toggle={toggleSavedJob} />}
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <JobSearchFilterPanel
            language={language}
            filters={{ ...searchFilters, savedOnly: showSavedOnly }}
            initialOpen={showSaveForm}
            header={<h1 className="text-xl font-bold text-slate-950">{jobSearchText(language, "Browse Jobs")}</h1>}
          >
            <div className="space-y-5">
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Search")}</span>
                <input
                  value={keyword}
                  maxLength={100}
                  onChange={(event) => {
                    setKeyword(event.target.value);
                    resetPage();
                  }}
                  placeholder={jobSearchText(language, "Job title, keyword, employer")}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  type="search"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Date posted")}</span>
                <select
                  value={postedWithinDays ?? ""}
                  onChange={(event) => updateSearchOption("postedWithinDays", event.target.value)}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{jobSearchText(language, "Any time")}</option>
                  {publicationWindows.map((days) => <option key={days} value={days}>{jobSearchText(language, `Last ${days} days`)}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Application deadline")}</span>
                <select
                  value={closingWithinDays ?? ""}
                  onChange={(event) => updateSearchOption("closingWithinDays", event.target.value)}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{jobSearchText(language, "Any time")}</option>
                  {([3, 7, 14] as const).map((days) => <option key={days} value={days}>{jobSearchText(language, `Next ${days} days`)}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Work mode")}</span>
                <select
                  value={workMode ?? ""}
                  onChange={(event) => updateSearchOption("workMode", event.target.value)}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{jobSearchText(language, "Any work mode")}</option>
                  <option value="onsite">{jobSearchText(language, "On-site")}</option>
                  <option value="hybrid">{jobSearchText(language, "Hybrid")}</option>
                  <option value="remote">{jobSearchText(language, "Remote")}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Location")}</span>
                <select
                  value={location}
                  onChange={(event) => {
                    setLocation(event.target.value);
                    resetPage();
                  }}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{jobSearchText(language, "All locations")}</option>
                  {location && !locations.includes(location) ? <option value={location}>{location}</option> : null}
                  {locations.map((locationOption) => (
                    <option key={locationOption} value={locationOption}>
                      {locationOption}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset>
                <legend className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Job type")}</legend>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {employmentTypes.map((employmentType) => (
                    <label
                      key={employmentType}
                      className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700"
                    >
                      <input
                        checked={selectedEmploymentTypes.includes(employmentType)}
                        onChange={() => toggleEmploymentType(employmentType)}
                        type="checkbox"
                        className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      {jobSearchText(language, employmentTypeLabels[employmentType])}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Maximum starting salary")}</span>
                <input
                  value={salaryCap ?? ""}
                  onChange={(event) => {
                    setSalaryCap(event.target.value === "" ? undefined : Number(event.target.value));
                    resetPage();
                  }}
                  min={0}
                  max={10_000_000}
                  type="number"
                  placeholder={jobSearchText(language, "Any salary")}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Desired minimum salary (THB / month)")}</span>
                <input value={salaryFloor ?? ""} type="number" min={0} max={10_000_000}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  onChange={(event) => {
                    const value = event.target.valueAsNumber;
                    setSalaryFloor(Number.isInteger(value) && value >= 0 && value <= 10_000_000 ? value : undefined);
                    resetPage();
                  }} />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Category")}</span>
                <select
                  value={category}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    resetPage();
                  }}
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{jobSearchText(language, "All categories")}</option>
                  {category && !categories.includes(category) ? <option value={category}>{category}</option> : null}
                  {categories.map((categoryOption) => (
                    <option key={categoryOption} value={categoryOption}>
                      {categoryOption}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {invalidSalary ? <p role="alert" className="text-red-700">{jobSearchText(language,"Minimum salary cannot exceed the salary ceiling.")}</p> : !showSavedOnly ? (
              <SaveJobSearchForm
                initialOpen={showSaveForm}
                filters={searchFilters}
              />
            ) : null}
          </JobSearchFilterPanel>

          <section className="space-y-4" aria-live="polite">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-semibold text-emerald-700">
                  {showSavedOnly ? jobSearchText(language, "Saved jobs view") : jobSearchText(language, "Published roles")}
                </p>
                <h2 className="text-2xl font-bold text-slate-950">
                  {jobResultCount(language, showSavedOnly ? visibleItems.length : result?.pagination.total ?? 0, showSavedOnly)}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={pendingJobIds.length > 0}
                  aria-pressed={showSavedOnly}
                  onClick={() => {
                    setShowSavedOnly((current) => !current);
                    resetPage();
                  }}
                  className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-emerald-100 ${
                    showSavedOnly
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-emerald-700"
                  }`}
                >
                  <span>{jobSearchText(language, "Saved only")}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {savedJobIds.length}
                  </span>
                </button>
                <select
                  aria-label={jobSearchText(language, "Sort by")}
                  value={sort}
                  onChange={(event) => updateSearchOption("sort", event.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 sm:w-44"
                >
                  <option value="newest">{jobSearchText(language, "Newest first")}</option>
                  <option value="salary_desc">{jobSearchText(language, "Highest salary")}</option>
                  <option value="closing_soon">{jobSearchText(language, "Closing soon")}</option>
                  <option value="relevance">{jobSearchText(language, "Best match")}</option>
                </select>
              </div>
            </div>

            {showSavedOnly && (
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center">
                <p>
                  {jobSearchText(language, "Showing only roles you have bookmarked. Search filters and sorting still apply to your saved jobs.")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowSavedOnly(false);
                    resetPage();
                  }}
                  className="shrink-0 font-bold text-emerald-800 underline hover:text-emerald-950"
                >
                  {jobSearchText(language, "Show all published roles")}
                </button>
              </div>
            )}

            {isLoading && <LoadingCards />}

            {!isLoading && error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-8 text-center">
                <h3 className="text-lg font-bold text-rose-950">{jobSearchText(language, "Job listings are unavailable")}</h3>
                <p className="mt-2 text-sm text-rose-700">{jobSearchText(language, error)}</p>
                <button
                  type="button"
                  onClick={() => setReloadToken((token) => token + 1)}
                  className="mt-5 rounded-md bg-rose-700 px-4 py-2 text-sm font-bold text-white hover:bg-rose-800"
                >
                  {jobSearchText(language, "Try again")}
                </button>
              </div>
            )}

            {showSavedOnly && <SavedJobsComparison ids={comparedSavedJobs} onRemove={id => setComparedJobs(previous => previous.filter(value => value !== id))} />}
            {!invalidSalary && !isLoading && !error && (
              <div className="space-y-4">
                {visibleItems.map((job) => {
                  const isBookmarked = savedJobIds.includes(job.id);
                  const isBookmarkPending = pendingJobIds.includes(job.id);

                  return (
                    <JobListingCard
                      language={language}
                      key={job.id}
                      job={job}
                      href={`/jobseeker/browse/${job.id}${keyword.trim() ? "?source=search" : ""}`}
                      actions={<>
                        {showSavedOnly && isBookmarked ? <label className="flex items-center gap-1 text-sm">
                          <input type="checkbox" checked={comparedSavedJobs.includes(job.id)} aria-label={`${jobSearchText(language, "Compare job")} ${job.title}`}
                            disabled={comparedSavedJobs.length >= 3 && !comparedSavedJobs.includes(job.id)} onChange={(event) => {
                              const checked = event.target.checked;
                              setComparedJobs(checked ? [...comparedSavedJobs, job.id] : comparedSavedJobs.filter((id) => id !== job.id));
                            }} />{jobSearchText(language, "Compare job")}
                        </label> : null}
                        <button
                          type="button"
                          disabled={isBookmarkPending}
                          aria-pressed={isBookmarked}
                          onClick={() => void toggleSavedJob(job.id)}
                          aria-label={isBookmarked ? jobSearchText(language, "Remove bookmark") : jobSearchText(language, "Save job")}
                          className="flex size-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-emerald-200 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className={`size-5 ${isBookmarked ? "fill-emerald-600 stroke-emerald-600" : "fill-none stroke-current"}`}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                          </svg>
                        </button>
                      </>}
                    />
                  );
                })}

                {visibleItems.length === 0 && (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
                    <h3 className="text-lg font-bold text-slate-950">
                      {showSavedOnly ? jobSearchText(language, "No saved jobs on this page") : jobSearchText(language, "No jobs match these filters")}
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      {showSavedOnly
                        ? jobSearchText(language, "Bookmark roles using the save icon or switch back to all published roles.")
                        : jobSearchText(language, "Try a broader keyword, location, or salary range.")}
                    </p>
                  </div>
                )}
              </div>
            )}

            {!isLoading && !error && result && result.pagination.lastPage > 1 && (
              <nav
                aria-label={jobSearchText(language, "Job listing pages")}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                  className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {jobSearchText(language, "Previous")}
                </button>
                <span className="text-sm font-medium text-slate-600">
                  {jobPageNumber(language, result.pagination.currentPage, result.pagination.lastPage)}
                </span>
                <button
                  type="button"
                  disabled={page >= result.pagination.lastPage}
                  onClick={() => setPage((currentPage) => currentPage + 1)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {jobSearchText(language, "Next")}
                </button>
              </nav>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
