"use client";

import { PrivateFileScanStatus } from "@/features/applications/presentation/components/PrivateFileScanStatus";

import { useJobBoardText, useJobBoardDateFormat } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import type { JobOfferDecision } from "@/features/applications/application/dto/JobApplicationInput";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import {
  getResumeDownloadUrl,
  listJobseekerApplications,
  respondToJobOffer,
  withdrawJobApplication,
} from "@/features/applications/composition/applicationDependencies";
import type {
  JobApplication,
  JobApplicationPage,
  JobApplicationStatus,
} from "@/features/applications/domain/entities/JobApplication";
import {
  APPLICATION_HISTORY_PATH,
  applicationHistoryHref,
  applicationDetailFromHistoryHref,
  applicationStatusLabels,
  jobDetailFromHistoryHref,
  normalizeApplicationSearch,
  readApplicationHistoryFilters,
} from "@/features/applications/presentation/applicationHistoryNavigation";
import { JobOfferSection } from "@/features/applications/presentation/components/JobOfferSection";
import { Invitations } from "@/features/applications/presentation/components/Invitations";
import { ConsentDashboard } from "@/features/applications/presentation/components/ConsentDashboard";
import { CompareOffers, WeeklyGoals } from "@/features/applications/presentation/components/CandidatePlanning";
import { CandidateActions } from "@/features/applications/presentation/components/CandidateActions";
import { useJobseekerApplicationsStore } from "@/features/applications/presentation/store/jobseekerApplicationsStore";

const withdrawableStatuses = new Set<JobApplicationStatus>([
  "submitted",
  "reviewing",
  "shortlisted",
]);

function statusClassName(status: JobApplicationStatus): string {
  if (status === "hired") return "bg-emerald-100 text-emerald-800";
  if (status === "shortlisted") return "bg-sky-100 text-sky-800";
  if (status === "rejected") return "bg-rose-100 text-rose-800";
  if (status === "reviewing") return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

function isCurrentHistoryLocation(href: string): boolean {
  const { pathname, search } = window.location;
  return pathname === APPLICATION_HISTORY_PATH &&
    applicationHistoryHref(readApplicationHistoryFilters(new URLSearchParams(search))) === href;
}

export default function JobseekerApplicationsPage() {
  const t = useJobBoardText();
  return (
    <Suspense fallback={<p role="status" className="p-8 text-slate-600">{t("Loading applications…")}</p>}>
      <ApplicationHistory />
    </Suspense>
  );
}

function ApplicationHistory() {
  const dateFormat = useJobBoardDateFormat();
  const t = useJobBoardText();
  const filters = readApplicationHistoryFilters(useSearchParams());
  const { search, status, page } = filters;
  const historyHref = applicationHistoryHref(filters);
  const [draft, setDraft] = useState({ source: search, value: search });
  const searchInput = draft.source === search ? draft.value : search;
  const normalizedDraft = normalizeApplicationSearch(searchInput);
  const [load, setLoad] = useState<{ href: string; revision: number; result: JobApplicationPage | null } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const currentLoad = load?.href === historyHref && load.revision === reloadToken ? load : null;
  const isLoading = currentLoad === null;
  const result = currentLoad?.result ?? null;
  const loadFailed = currentLoad !== null && result === null;
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const successRef = useRef<HTMLParagraphElement>(null);
  const [pendingWithdrawApplication, setPendingWithdrawApplication] =
    useState<JobApplication | null>(null);
  const [pendingOfferDecision, setPendingOfferDecision] = useState<{
    applicationId: number;
    offerId: string;
    decision: JobOfferDecision;
  } | null>(null);
  const recordApplication = useJobseekerApplicationsStore(
    (state) => state.recordApplication,
  );

  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);

  useEffect(() => {
    if (normalizedDraft === search) return;

    const timer = window.setTimeout(() => {
      if (isCurrentHistoryLocation(historyHref)) {
        window.history.replaceState(null, "", applicationHistoryHref({ search: normalizedDraft, status, page: 1 }));
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [historyHref, normalizedDraft, search, status]);

  useEffect(() => {
    let active = true;
    listJobseekerApplications
      .execute({
        status,
        search: search || undefined,
        page,
        perPage: 10,
      })
      .then((response) => {
        if (!active) return;
        const lastPage = Math.max(1, response.pagination.lastPage);
        if (page > lastPage && isCurrentHistoryLocation(historyHref)) {
          window.history.replaceState(null, "", applicationHistoryHref({ search, status, page: lastPage }));
          return;
        }
        setLoad({ href: historyHref, revision: reloadToken, result: response });
      })
      .catch(() => {
        if (active) setLoad({ href: historyHref, revision: reloadToken, result: null });
      });

    return () => {
      active = false;
    };
  }, [historyHref, page, reloadToken, search, status]);

  const changeStatus = (nextStatus?: JobApplicationStatus): void => {
    setSuccess(null);
    setActionError(null);
    window.history.replaceState(null, "", applicationHistoryHref({ search: normalizedDraft, status: nextStatus, page: 1 }));
  };

  const changeSearch = (value: string): void => {
    setDraft({ source: search, value });
  };

  const reviewOfferDecision = (application: JobApplication, decision: JobOfferDecision): void => {
    const offer = application.offer;
    if (offer?.status === "pending") {
      setPendingOfferDecision({ applicationId: application.id, offerId: offer.id, decision });
    }
  };

  const saveApplication = async (update: () => Promise<JobApplication>, message: string): Promise<void> => {
    setIsSaving(true);
    setActionError(null);
    setSuccess(null);
    try {
      const updated = await update();
      recordApplication(updated);
      setSuccess(message);
      setReloadToken((token) => token + 1);
    } catch (caught) {
      setActionError(caught instanceof JobApplicationRequestError ? caught.message : "Your change could not be saved. Refresh and try again.");
      if (caught instanceof JobApplicationRequestError && caught.fieldErrors.offer) {
        setReloadToken((token) => token + 1);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const counts = load?.result?.counts;

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold text-emerald-700">{t("Jobseeker portal")}</p>
            <h1 className="mt-1 text-3xl font-bold">{t("My applications")}</h1>
            <p className="mt-2 text-sm text-slate-500">
              {t("Track your applications, review and respond to job offers, and download submitted resumes.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                type="search"
                aria-label={t("Search application history")}
                placeholder={t("Search job title or cover letter…")}
                value={searchInput}
                maxLength={100}
                onChange={(event) => changeSearch(event.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 sm:w-64"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => changeSearch("")}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  {t("Clear")}
                </button>
              ) : null}
            </div>
            <select
              aria-label={t("Filter application history by status")}
              value={status ?? ""}
              onChange={(event) =>
                changeStatus((event.target.value || undefined) as JobApplicationStatus | undefined)
              }
              className="rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t("All statuses")}</option>
              {Object.entries(applicationStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
            <Link
              href="/jobseeker/interviews"
              className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-center text-sm font-bold text-slate-800 hover:bg-slate-50"
            >
              {t("My interviews")}
            </Link>
            <Link
              href="/jobseeker/browse"
              className="rounded-md bg-slate-950 px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-slate-800"
            >
              {t("Browse jobs")}
            </Link>
          </div>
        </header>

        <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {([
            ["Total", counts?.total],
            ["Submitted", counts?.submitted],
            ["Reviewing", counts?.reviewing],
            ["Shortlisted", counts?.shortlisted],
            ["Hired", counts?.hired],
            ["Closed", counts ? counts.rejected + counts.withdrawn : undefined],
          ] as const).map(([label, value]) => (
            <div key={label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase text-slate-500">{t(label)}</p>
              <p className="mt-2 text-2xl font-bold">{value ?? "—"}</p>
            </div>
          ))}
        </div>

        {actionError ? (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            {t(actionError)}
          </div>
        ) : null}
        {success ? (
          <div role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            <p ref={successRef} tabIndex={-1}>{t(success)}</p>
          </div>
        ) : null}

        <div className="my-4 grid gap-3"><CompareOffers/><WeeklyGoals/><ConsentDashboard/><Invitations/></div>
        <CandidateActions revision={reloadToken} />

        {loadFailed ? (
          <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <p role="alert">{t("Your application history could not be loaded.")}</p>
            <button
              type="button"
              onClick={() => setReloadToken((token) => token + 1)}
              className="mt-3 rounded-md border border-rose-200 bg-white px-4 py-2 font-bold hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("Try again")}
            </button>
          </div>
        ) : null}

        <section className="mt-6 space-y-4" aria-live="polite" aria-busy={isLoading}>
          {isLoading
            ? [1, 2, 3].map((item) => (
                <div key={item} aria-hidden="true" className="h-44 animate-pulse rounded-xl bg-white shadow-sm" />
              ))
            : null}

          {!isLoading && result?.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h2 className="text-xl font-bold">{t("No applications found")}</h2>
              <p className="mt-2 text-sm text-slate-500">
                {t("Apply to a published role or adjust your search and status filters.")}
              </p>
              <Link
                href="/jobseeker/browse"
                className="mt-5 inline-flex rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                {t("Browse roles")}
              </Link>
            </div>
          ) : null}

          {!isLoading && result
            ? result.items.map((application) => (
                <article
                  key={application.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <Link
                        href={jobDetailFromHistoryHref(application.jobListing.id, filters)}
                        className="text-xl font-bold text-slate-950 hover:text-emerald-700"
                      >
                        {application.jobListing.title}
                      </Link>
                      <p className="mt-2 text-sm text-slate-500">
                        {t("Applied")}{" "}
                        {dateFormat.format(
                          new Date(application.appliedAt),
                        )}
                      </p>
                    </div>
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-bold ${statusClassName(application.status)}`}
                    >
                      {t(applicationStatusLabels[application.status])}
                    </span>
                  </div>

                  <p className="mt-5 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                    {application.coverLetter}
                  </p>

                  {application.offer ? (
                    <div className="mt-5">
                      <JobOfferSection
                        applicationId={application.id}
                        offer={application.offer}
                        hiringTargetReached={application.hiringTargetReached}
                        pendingActions={(
                          <div className="mt-4 flex flex-wrap gap-3">
                            {!application.hiringTargetReached ? <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => reviewOfferDecision(application, "accept")}
                              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              {t("Accept offer")}
                            </button> : null}
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => reviewOfferDecision(application, "decline")}
                              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              {t("Decline offer")}
                            </button>
                          </div>
                        )}
                      />
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <Link href={applicationDetailFromHistoryHref(application.id, filters)} className="text-sm font-bold text-emerald-800 hover:underline">
                      {t("View application")}
                    </Link>
                    <div className="text-sm">
                      {application.resume.available ? (
                        <a
                          href={getResumeDownloadUrl.execute(application.id)}
                          className="font-bold text-emerald-700 hover:underline"
                        >
                          {t("Download")} {application.resume.originalName ?? "resume.pdf"}
                        </a>
                      ) : application.resume.scanStatus ? (
                        <PrivateFileScanStatus status={application.resume.scanStatus} />
                      ) : (
                        <span className="text-slate-400">{t("No resume attached")}</span>
                      )}
                    </div>
                    {withdrawableStatuses.has(application.status) ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setPendingWithdrawApplication(application)}
                        className="rounded-md border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {t("Withdraw application")}
                      </button>
                    ) : null}
                  </div>
                </article>
              ))
            : null}

          {!isLoading && result && result.pagination.lastPage > 1 ? (
            <nav
              aria-label={t("Application history pages")}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-4"
            >
              <button
                type="button"
                disabled={page <= 1 || normalizedDraft !== search}
                onClick={() => window.history.replaceState(null, "", applicationHistoryHref({ ...filters, page: page - 1 }))}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Previous")}
              </button>
              <span className="text-sm text-slate-600">
                {t("Page")} {result.pagination.currentPage} {t("of")} {result.pagination.lastPage}
              </span>
              <button
                type="button"
                disabled={page >= result.pagination.lastPage || normalizedDraft !== search}
                onClick={() => window.history.replaceState(null, "", applicationHistoryHref({ ...filters, page: page + 1 }))}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Next")}
              </button>
            </nav>
          ) : null}
        </section>
      </div>

      <ConfirmActionDialog
        isOpen={pendingWithdrawApplication !== null}
        title={t("Withdraw application?")}
        description={
          pendingWithdrawApplication
            ? t("Withdraw your application for \"{title}\"? The employer will be notified and this cannot be undone.").replace("{title}", () => pendingWithdrawApplication.jobListing.title)
            : t("The employer will be notified and this cannot be undone.")
        }
        confirmLabel={t("Withdraw application")}
        onCancel={() => setPendingWithdrawApplication(null)}
        onConfirm={async () => {
          const target = pendingWithdrawApplication;
          setPendingWithdrawApplication(null);
          if (target) {
            await saveApplication(() => withdrawJobApplication.execute(target.id), "Application withdrawn.");
          }
        }}
      />
      <ConfirmActionDialog
        isOpen={pendingOfferDecision !== null}
        title={pendingOfferDecision?.decision === "accept" ? t("Accept job offer?") : t("Decline job offer?")}
        description={pendingOfferDecision?.decision === "accept"
          ? t("The employer will be notified and any open interviews for this application will be cancelled.")
          : t("The employer will be notified. Your application will remain shortlisted.")}
        confirmLabel={pendingOfferDecision?.decision === "accept" ? t("Accept offer") : t("Decline offer")}
        tone={pendingOfferDecision?.decision === "accept" ? "primary" : "danger"}
        onCancel={() => setPendingOfferDecision(null)}
        onConfirm={async () => {
          const target = pendingOfferDecision;
          setPendingOfferDecision(null);
          if (target) {
            await saveApplication(
              () => respondToJobOffer.execute(target.applicationId, target.offerId, target.decision),
              target.decision === "accept" ? "You accepted the job offer." : "You declined the job offer.",
            );
          }
        }}
      />
    </main>
  );
}
