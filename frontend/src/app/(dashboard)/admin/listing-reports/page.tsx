"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ListingReportPagination } from "@/features/admin/presentation/components/ListingReportPagination";
import {
  jobListingModeration,
  type JobListingReportFilter,
  type JobListingReportPage,
} from "@/features/jobs/infrastructure/http/LaravelJobListingModerationRepository";
import { jobListingReportCategoryLabel } from "@/features/jobs/presentation/jobListingReportLabels";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default function ListingReportsPage() {
  const t = useJobBoardText();
  const [filter, setFilter] = useState<JobListingReportFilter>("pending");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<JobListingReportPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    jobListingModeration.list(filter, page).then((next) => {
      if (active) {
        setResult(next);
        setError(null);
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Reports could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [filter, page, reload]);

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-3xl font-bold">{t("Listing reports")}</h1>
          <Link href="/admin/moderation-triage" className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline">{t("Moderation queue")}</Link>
          <label className="text-sm font-semibold">
            {t("Report status")}
            <select
              value={filter}
              onChange={(event) => {
                setLoading(true);
                setError(null);
                setPage(1);
                setFilter(event.target.value as JobListingReportFilter);
              }}
              className="ml-3 rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              <option value="pending">{t("Pending")}</option>
              <option value="revision_pending">{t("Revisions awaiting review")}</option>
              <option value="reviewed">{t("Reviewed")}</option>
              <option value="all">{t("All reports")}</option>
            </select>
          </label>
        </header>
        {loading ? <LoadingSkeleton label={t("Loading reports…")} shape="rows" /> : null}
        {!loading && error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6">
            <p role="alert" className="text-rose-900">{error}</p>
            <button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1); }} className="mt-3 font-semibold underline">{t("Try again")}</button>
          </div>
        ) : null}
        {!loading && !error && result ? (
          <section aria-label={t("Reports")} className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            {result.items.length === 0 ? <p className="text-sm text-slate-600">{t("No reports match this status.")}</p> : (
              <ul className="divide-y divide-slate-200">
                {result.items.map((report) => (
                  <li key={report.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <Link href={`/admin/listing-reports/${report.id}`} className="font-bold text-emerald-800 hover:underline [overflow-wrap:anywhere]">
                        {report.listingTitle}
                        <span className="sr-only"> {t("· Report #")}{report.id}</span>
                      </Link>
                      <p className="mt-1 text-sm text-slate-600">
                        {report.employerName} · {jobListingReportCategoryLabel(report.category)} · <time dateTime={report.createdAt}>{dateFormat.format(new Date(report.createdAt))}</time>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-slate-100 px-3 py-1">
                        {filter === "revision_pending" ? t("Revision pending") : report.reviewedAt ? t("Reviewed") : t("Pending")}
                      </span>
                      {report.moderationHidden ? <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-900">{t("Hidden")}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <ListingReportPagination page={page} lastPage={result.pagination.lastPage} onPage={(nextPage) => { setLoading(true); setPage(nextPage); }} />
          </section>
        ) : null}
      </div>
    </main>
  );
}
