"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { correctedKeywordNote, jobResultCount, jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import { searchJobs } from "@/features/jobs/composition/jobDependencies";
import {
  type EmploymentType,
  type JobSearchResult,
} from "@/features/jobs/domain/entities/JobListing";
import { useSavedJobsStore } from "@/features/jobs/presentation/store/savedJobsStore";
import { JobBrowseFilterFields, type EditableJobFilters, type JobSearchOption } from "@/features/jobs/presentation/components/JobBrowseFilterFields";
import { JobListingPagination } from "@/features/jobs/presentation/components/JobListingPagination";
import { SaveJobButton } from "@/features/jobs/presentation/components/SaveJobButton";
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
  return <LoadingSkeleton label={jobSearchText(language, "Loading job listings")} shape="cards" />;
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
      initial={filters}
      showSaveForm={params.get("saveSearch") === "1"}
    />
  );
}

function BrowseJobs({ initial, showSaveForm }: { initial: JobSearchFilters; showSaveForm: boolean }) {
  const accountId = useAuthStore(state => state.user?.id);
  const language = useJobSearchLanguage();
  const [edited, setEdited] = useState<EditableJobFilters>({
    keyword: initial.keyword ?? "",
    location: initial.location ?? "",
    category: initial.category ?? "",
    employmentTypes: initial.employmentTypes,
    salaryCap: initial.salaryCap,
    salaryFloor: initial.salaryFloor,
  });
  const { keyword, location, category, employmentTypes: selectedEmploymentTypes, salaryCap, salaryFloor } = edited;
  const invalidSalary = salaryCap != null && salaryFloor != null && salaryFloor > salaryCap;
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
            "We could not load job listings. Please try again.",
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

  function updateSearchOption(field: JobSearchOption, value: string) {
    const url = new URL(window.location.href);
    if (value && value !== "newest") url.searchParams.set(field, value);
    else url.searchParams.delete(field);
    url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
    resetPage();
  }

  function changeFilters(change: Partial<EditableJobFilters>): void {
    resetPage();
    setEdited((current) => ({ ...current, ...change }));
  }

  const visibleItems = (result?.items ?? []).filter(
    (job) => !showSavedOnly || savedJobIds.includes(job.id),
  );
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
    <main className="min-h-screen bg-slate-50 px-4 py-5 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{jobSearchText(language, "Browse Jobs")}</h1>
          <a href="#job-tools" className="text-sm font-semibold text-emerald-800 underline underline-offset-4">{jobSearchText(language, "My job tools")} ↓</a>
        </div>
        <div className="grid gap-4 lg:gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <JobSearchFilterPanel
            language={language}
            filters={{ ...searchFilters, savedOnly: showSavedOnly }}
            initialOpen={showSaveForm}
          >
            <JobBrowseFilterFields
              filters={edited}
              options={{ workMode, closingWithinDays, postedWithinDays }}
              locations={result?.facets.locations ?? []}
              categories={result?.facets.categories ?? []}
              typeOptions={employmentTypes}
              onChange={changeFilters}
              onOptionChange={updateSearchOption}
            />
            {invalidSalary ? <p role="alert" className="text-red-700">{jobSearchText(language,"Minimum salary cannot exceed the salary ceiling.")}</p> : !showSavedOnly ? (
              <SaveJobSearchForm
                initialOpen={showSaveForm}
                filters={searchFilters}
              />
            ) : null}
          </JobSearchFilterPanel>

          <section id="job-results" className="min-w-0 space-y-4" aria-live="polite">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-bold text-slate-950">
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
                {result?.correctedKeyword && <p className="text-sm text-slate-700">{correctedKeywordNote(language, keyword.trim(), result.correctedKeyword)}</p>}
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
                        <SaveJobButton isSaved={isBookmarked} isPending={isBookmarkPending} onToggle={() => void toggleSavedJob(job.id)} />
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
              <JobListingPagination page={page} pagination={result.pagination} onPage={setPage} />
            )}
          </section>
        </div>
        <section id="job-tools" className="scroll-mt-4 space-y-3 border-t border-slate-200 pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{jobSearchText(language, "My job tools")}</h2>
            <a href="#job-results" className="text-sm font-semibold text-emerald-800 underline">{jobSearchText(language, "Back to results")} ↑</a>
          </div>
          <RecentViews />
          {accountId && <BookmarkNotes key={`notes-${accountId}`} accountId={accountId} />}
          {accountId && <CandidateCalendar key={`calendar-${accountId}`} accountId={accountId} />}
          {!showSavedOnly && <Recommendations saved={savedJobIds} pending={pendingJobIds} toggle={toggleSavedJob} />}
        </section>
      </div>
    </main>
  );
}
