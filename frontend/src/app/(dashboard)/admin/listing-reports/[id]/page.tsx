"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ListingReportPagination } from "@/features/admin/presentation/components/ListingReportPagination";
import {
  JobListingModerationRequestError,
  jobListingModeration,
  type JobListingReportDetail,
  type JobListingReviewInput,
} from "@/features/jobs/infrastructure/http/LaravelJobListingModerationRepository";
import { jobListingReportCategoryLabel } from "@/features/jobs/presentation/jobListingReportLabels";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const actionLabels = { dismiss: "Dismiss report", hide: "Hide listing", restore: "Restore listing", request_changes: "Request changes" } as const;
const historyLabels = { dismiss: "Report dismissed", hide: "Listing hidden", restore: "Listing restored", request_changes: "Changes requested" } as const;
const revisionLabels = { pending: "Awaiting review", approved: "Approved", changes_requested: "Changes requested" } as const;
const sectionClass = "space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const bodyClass = "whitespace-pre-wrap text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]";

function availableActions(data: JobListingReportDetail): Array<JobListingReviewInput["action"]> {
  if (data.revision?.status === "pending") return ["restore", "request_changes"];
  if (data.canRestore) return ["restore"];
  if (data.report.reviewedAt) return [];
  return data.report.moderationHidden ? ["dismiss"] : ["dismiss", "hide"];
}

export default function ListingReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ListingReportDetail key={id} reportId={Number(id)} />;
}

function ListingReportDetail({ reportId }: { reportId: number }) {
  const t = useJobBoardText();
  const [historyPage, setHistoryPage] = useState(1);
  const [data, setData] = useState<JobListingReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    jobListingModeration.get(reportId, historyPage).then((detail) => {
      if (active) {
        setData(detail);
        setLoadError(null);
      }
    }).catch((reason: unknown) => {
      if (active) setLoadError(reason instanceof Error ? reason.message : "The report could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [reportId, historyPage, reload]);

  const refresh = () => {
    setLoading(true);
    setReload((value) => value + 1);
  };

  const actions = data ? availableActions(data) : [];
  const revision = data?.revision;
  const reviewingRevision = revision?.status === "pending";
  const [selectedAction, setSelectedAction] = useState("");

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const action = actions.find((entry) => entry === values.get("action"));
    const reason = String(values.get("reason") ?? "").trim();
    const employerFeedback = String(values.get("employerFeedback") ?? "").trim() || null;
    if (!action || !reason || (action === "request_changes" && !employerFeedback)) {
      setReviewError("Choose a decision, enter a reason and add employer feedback if you request changes.");
      return;
    }
    setSubmitting(true);
    setReviewError(null);
    setNotice(null);
    try {
      await jobListingModeration.review(reportId, { action, reason, employerFeedback,
        ...(reviewingRevision ? { revisionId: revision.id } : {}) });
      form.reset();
      setSelectedAction("");
      setNotice(historyLabels[action]);
      setHistoryPage(1);
      refresh();
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "The decision could not be saved.");
      if (error instanceof JobListingModerationRequestError && error.status === 409) refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const report = data?.report;

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link href="/admin/listing-reports" className="text-sm font-bold text-emerald-800 hover:underline">{t("← Back to listing reports")}</Link>
        {loading && !data ? <LoadingSkeleton label={t("Loading report…")} shape="form" /> : null}
        {loading && data ? <p role="status" className={sectionClass}>{t("Loading report…")}</p> : null}
        {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-4 font-semibold text-emerald-900">{notice}</p> : null}
        {reviewError ? <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-900">{reviewError}</p> : null}
        {!loading && loadError ? (
          <div className={sectionClass}>
            <p role="alert">{loadError}</p>
            <button type="button" className="font-semibold underline" onClick={refresh}>{t("Try again")}</button>
          </div>
        ) : null}
        {!loading && !loadError && data && report ? (
          <>
            <header className={sectionClass}>
              <p className="text-sm font-semibold text-slate-600">{t("Report #")}{report.id} · {report.employerName}</p>
              <h1 className="text-3xl font-bold [overflow-wrap:anywhere]">{report.listingTitle}</h1>
              <p className="text-sm text-slate-700">
                {t("Listing status")} <strong className="capitalize">{report.listingStatus}</strong>
                {report.moderationHidden ? " · Hidden by moderation" : ""}
              </p>
            </header>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0 space-y-5">
                <section aria-labelledby="report-reason" className={sectionClass}>
                  <h2 id="report-reason" className="text-lg font-bold">{jobListingReportCategoryLabel(report.category)}</h2>
                  <p className="text-sm text-slate-600">{report.reporterName ?? "Former candidate"} · <time dateTime={report.createdAt}>{dateFormat.format(new Date(report.createdAt))}</time></p>
                  <p className={bodyClass}>{report.details}</p>
                </section>
                <section className={sectionClass}>
                  <h2 className="text-lg font-bold">{t("Listing at the time of the report")}</h2>
                  <p className="font-semibold [overflow-wrap:anywhere]">{report.reportedTitle}</p>
                  <p className={bodyClass}>{report.reportedDescription}</p>
                  {report.reportedDescription !== report.currentDescription ? (
                    <details className="border-t border-slate-200 pt-3">
                      <summary className="cursor-pointer font-semibold">{t("Current listing description")}</summary>
                      <p className={`mt-3 ${bodyClass}`}>{report.currentDescription}</p>
                    </details>
                  ) : null}
                </section>
                {revision ? (
                  <section aria-labelledby="submitted-revision" className={sectionClass}>
                    <h2 id="submitted-revision" className="text-lg font-bold">{t("Employer revision")}</h2>
                    <p className="text-sm text-slate-600">{revisionLabels[revision.status]} · <time dateTime={revision.submittedAt}>{dateFormat.format(new Date(revision.submittedAt))}</time></p>
                    <p className="font-semibold [overflow-wrap:anywhere]">{revision.snapshot.title}</p>
                    <p className={bodyClass}>{revision.snapshot.description}</p>
                    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm text-slate-700">
                      <dt>{t("Location")}</dt><dd>{revision.snapshot.location}</dd>
                      <dt>{t("Category")}</dt><dd>{revision.snapshot.category}</dd>
                      <dt>{t("Employment")}</dt><dd>{employmentTypeLabels[revision.snapshot.employmentType]}</dd>
                      <dt>{t("Salary")}</dt><dd>{revision.snapshot.salaryMinimum.toLocaleString()} – {revision.snapshot.salaryMaximum.toLocaleString()} {revision.snapshot.currency}</dd>
                      <dt>{t("Hiring target")}</dt><dd>{revision.snapshot.hiringTarget ?? "Open"}</dd>
                      <dt>{t("Application deadline")}</dt><dd>{revision.snapshot.applicationDeadline ?? "Open"}</dd>
                    </dl>
                    {revision.snapshot.screeningQuestions?.length ? (
                      <div className="space-y-2 text-sm">
                        <h3 className="font-bold">{t("Screening questions")}</h3>
                        <ol className="list-decimal space-y-1 pl-5">
                          {revision.snapshot.screeningQuestions.map((question, index) => (
                            <li key={index} className="[overflow-wrap:anywhere]">{question.prompt} · {question.required ? t("Required") : t("Optional")}</li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                  </section>
                ) : null}
              </div>
              <section aria-labelledby="review-decision" className={sectionClass}>
                <h2 id="review-decision" className="text-lg font-bold">{t("Review decision")}</h2>
                {actions.length ? (
                  <form onSubmit={review} className="space-y-3">
                    <label className="block text-sm font-semibold">
                      {t("Decision")}
                      <select name="action" key={actions.join("-")} defaultValue={actions.length === 1 ? actions[0] : ""} onChange={(event) => setSelectedAction(event.target.value)} required className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2">
                        <option value="" disabled>{t("Choose a decision")}</option>
                        {actions.map((action) => <option key={action} value={action}>{reviewingRevision && action === "restore" ? t("Approve and restore listing") : actionLabels[action]}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold">
                      {t("Decision reason")}
                      <textarea name="reason" aria-describedby="private-decision-note" required maxLength={2000} rows={4} className="mt-1 w-full resize-y rounded-md border border-slate-300 p-2 font-normal" />
                    </label>
                    <p id="private-decision-note" className="text-xs text-slate-600">{t("Only moderators can see the decision reason.")}</p>
                    {selectedAction === "hide" || reviewingRevision ? (
                      <label className="block text-sm font-semibold">
                        {t("Employer feedback")}
                        <textarea name="employerFeedback" required={selectedAction === "request_changes"} maxLength={2000} rows={4} className="mt-1 w-full resize-y rounded-md border border-slate-300 p-2 font-normal" />
                        <span className="mt-1 block text-xs font-normal text-slate-600">{t("The employer will see this message. Omit reporter details.")}</span>
                      </label>
                    ) : null}
                    <button type="submit" disabled={submitting} className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
                      {submitting ? t("Saving…") : t("Save decision")}
                    </button>
                  </form>
                ) : (
                  <p className="text-sm text-slate-600">{t("This report has been reviewed.")}</p>
                )}
              </section>
            </div>
            <section aria-labelledby="review-history" className={sectionClass}>
              <h2 id="review-history" className="text-lg font-bold">{t("Review history")}</h2>
              {data.history.items.length ? (
                <ol className="divide-y divide-slate-200">
                  {data.history.items.map((entry) => (
                    <li className="space-y-1 py-3" key={entry.id}>
                      <p className="font-semibold">{historyLabels[entry.action]}</p>
                      <p className="text-xs text-slate-600">
                        {entry.adminName} · <time dateTime={entry.createdAt}>{dateFormat.format(new Date(entry.createdAt))}</time>
                        {entry.reportId !== report.id ? <> · <Link className="underline" href={`/admin/listing-reports/${entry.reportId}`}>{t("Report #")}{entry.reportId}</Link></> : null}
                      </p>
                      <p className={bodyClass}>{entry.reason}</p>
                      {entry.employerFeedback ? <p className={bodyClass}><span className="font-semibold">{t("Employer feedback")}</span> · {entry.employerFeedback}</p> : null}
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-slate-600">{t("No decisions recorded yet.")}</p>}
              <ListingReportPagination page={historyPage} lastPage={data.history.pagination.lastPage} onPage={(page) => { setLoading(true); setHistoryPage(page); }} />
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
