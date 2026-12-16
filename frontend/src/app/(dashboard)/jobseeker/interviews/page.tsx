"use client";

import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { InterviewRequestError } from "@/features/interviews/application/errors/InterviewRequestError";
import {
  confirmInterview,
  declineInterview,
  listCandidateInterviews,
} from "@/features/interviews/composition/interviewDependencies";
import type { Interview, InterviewPage, InterviewStatus } from "@/features/interviews/domain/entities/Interview";
import { InterviewCalendarButton } from "@/features/interviews/presentation/components/InterviewCalendarButton";
import { InterviewScheduleChange } from "@/features/interviews/presentation/components/InterviewScheduleChange";
import { InterviewRescheduleProposalPanel } from "@/features/interviews/presentation/components/InterviewRescheduleProposalPanel";
import { InterviewRescheduleRequestForm } from "@/features/interviews/presentation/components/InterviewRescheduleRequestForm";

const labels: Record<InterviewStatus, string> = {
  scheduled: "Action required",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  declined: "Declined",
  no_show: "No-show",
};

function time(language: string, interview: Interview, date = interview.scheduledAt): string {
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: interview.timezone,
  }).format(new Date(date));
}

export default function CandidateInterviewsPage() {
  return <Suspense><CandidateInterviews /></Suspense>;
}

function CandidateInterviews() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const params = useSearchParams();
  const [status, setStatus] = useState<InterviewStatus | undefined>(params.get("status") === "scheduled" ? "scheduled" : undefined);
  const [page, setPage] = useState(() => {
    const requested = Number(params.get("page"));
    return Number.isSafeInteger(requested) && requested >= 1 ? requested : 1;
  });
  const [result, setResult] = useState<InterviewPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<number | null>(null);
  const [proposingId, setProposingId] = useState<number | null>(null);
  const [pendingDecline, setPendingDecline] = useState<Interview | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    listCandidateInterviews
      .execute({ status, page, perPage: 10 })
      .then((response) => {
        if (active) {
          setResult(response);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError("Your interview schedule could not be loaded.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, reloadToken, status]);

  useEffect(() => {
    if (isLoading || !result || reloadToken !== 0) return;
    const hash = window.location.hash;
    if (/^#interview-\d+$/.test(hash)) document.getElementById(hash.slice(1))?.focus();
  }, [isLoading, reloadToken, result]);

  const refreshSchedule = (): void => {
    setProposingId(null);
    setIsLoading(true);
    setReloadToken((token) => token + 1);
  };

  const respond = async (id: number, action: "confirm" | "decline"): Promise<void> => {
    setRespondingId(id);
    setError(null);
    try {
      await (action === "confirm" ? confirmInterview : declineInterview).execute(id);
      if (window.location.hash === `#interview-${id}`) {
        setStatus(action === "confirm" ? "confirmed" : "declined");
        setPage(1);
      }
      refreshSchedule();
    } catch (caught) {
      setError(
        caught instanceof InterviewRequestError
          ? caught.message
          : "Your interview response could not be saved.",
      );
    } finally {
      setRespondingId(null);
    }
  };

  const filter = (next?: InterviewStatus): void => {
    if (status === next && page === 1) return;
    setProposingId(null);
    setStatus(next);
    setPage(1);
    setIsLoading(true);
  };

  const counts = result?.counts ?? {
    total: 0,
    scheduled: 0,
    confirmed: 0,
    cancelled: 0,
    completed: 0,
    declined: 0,
    noShow: 0,
  };

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold text-emerald-700">{t("Jobseeker portal")}</p>
            <h1 className="mt-1 text-3xl font-bold">{t("My interviews")}</h1>
            <p className="mt-2 text-sm text-slate-500">
              {t("Respond to interview invitations, propose a new time, and download calendar invites.")}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <select
              aria-label={t("Filter interviews by status")}
              value={status ?? ""}
              onChange={(event) =>
                filter((event.target.value || undefined) as InterviewStatus | undefined)
              }
              className="rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">{t("All interviews")}</option>
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
            <Link
              href="/jobseeker/applications"
              className="whitespace-nowrap rounded-md bg-slate-950 px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-slate-800"
            >
              {t("My applications")}
            </Link>
          </div>
        </header>

        {counts.total > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {([
              ["All interviews", counts.total, undefined],
              ["Awaiting confirmation", counts.scheduled, "scheduled"],
              ["Confirmed", counts.confirmed, "confirmed"],
              ["Completed", counts.completed, "completed"],
              ["Cancelled", counts.cancelled, "cancelled"],
              ["Declined", counts.declined, "declined"],
              ["No-show", counts.noShow, "no_show"],
            ] as const).map(([label, value, statusFilter]) => (
              <button
                key={label}
                type="button"
                aria-pressed={status === statusFilter}
                onClick={() => filter(statusFilter)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border bg-white px-3 py-2 transition ${
                  status === statusFilter
                    ? "border-emerald-500 ring-2 ring-emerald-100"
                    : "border-slate-200 hover:border-emerald-200"
                }`}
              >
                <p className="text-sm font-medium text-slate-700">{t(label)}</p>
                <p className="text-sm font-bold tabular-nums">{value}</p>
              </button>
            ))}
          </div>
        )}

        {error ? (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700"
          >
            {t(error)}
          </div>
        ) : null}

        <section aria-live="polite" className="mt-6 space-y-4">
          {isLoading
            ? [1, 2].map((item) => (
                <div key={item} className="h-64 animate-pulse rounded-xl bg-white shadow-sm" />
              ))
            : null}
          {!isLoading && result?.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h2 className="text-xl font-bold">{t("No interviews found")}</h2>
              <p className="mt-2 text-sm text-slate-500">
                {t("Interview invitations appear here after an employer shortlists and schedules you.")}
              </p>
            </div>
          ) : null}

          {!isLoading && result
            ? result.items.map((interview) => (
                <article
                  key={interview.id}
                  id={`interview-${interview.id}`}
                  tabIndex={-1}
                  className={`overflow-hidden rounded-xl border bg-white shadow-sm ${
                    interview.status === "scheduled" ? "border-amber-300" : "border-slate-200"
                  }`}
                >
                  <div className="grid gap-6 p-6 md:grid-cols-[1fr_280px]">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-xl font-bold">{interview.jobListing.title}</h2>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            interview.status === "confirmed"
                              ? "bg-emerald-100 text-emerald-800"
                              : interview.status === "scheduled"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {interview.status === "scheduled" && !interview.canCandidateRespond
                            ? t("Time passed")
                            : interview.status === "scheduled" && interview.rescheduleProposal?.status === "pending"
                              ? t("Awaiting employer response")
                              : t(labels[interview.status])}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-500">{t("with")} {interview.employer.name}</p>
                      {interview.noShowAt ? (
                        <p className="mt-2 text-sm text-slate-600">
                          {t("Outcome recorded")} <time dateTime={interview.noShowAt}>{time(language, interview, interview.noShowAt)}</time>
                        </p>
                      ) : null}
                      <div className="mt-6 rounded-lg bg-slate-950 p-5 text-white">
                        <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                          {t("Local schedule")}
                        </p>
                        <p className="mt-2 text-lg font-bold">{time(language, interview)}</p>
                        <p className="mt-1 text-xs text-slate-300">
                          {interview.timezone} · {interview.durationMinutes} {t("minutes")}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <InterviewScheduleChange interview={interview} />
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          {t("Location")}
                        </p>
                        {/^https?:\/\//i.test(interview.location) ? (
                          <a
                            href={interview.location}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 block break-all text-sm font-bold text-emerald-700 hover:underline"
                          >
                            {t("Open meeting link")}
                          </a>
                        ) : (
                          <p className="mt-1 text-sm text-slate-700">{interview.location}</p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          {t("Preparation notes")}
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">
                          {interview.notes || "No additional preparation notes."}
                        </p>
                      </div>
                      {interview.canCandidateRespond && interview.status === "scheduled" && interview.rescheduleProposal?.status !== "pending" ? (
                        <button
                          type="button"
                          disabled={respondingId !== null}
                          onClick={() => respond(interview.id, "confirm")}
                          className="w-full rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {t("Confirm attendance")}
                        </button>
                      ) : null}
                      {interview.canCandidateRespond && interview.rescheduleProposal?.status !== "pending" && proposingId !== interview.id ? (
                        <button
                          type="button"
                          disabled={respondingId !== null}
                          onClick={() => setProposingId(interview.id)}
                          className="w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {t("Request reschedule")}
                        </button>
                      ) : null}
                      {interview.canCandidateRespond ? (
                        <button
                          type="button"
                          disabled={respondingId !== null || proposingId === interview.id}
                          onClick={() => setPendingDecline(interview)}
                          className="w-full rounded-md border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          {t("Decline interview")}
                        </button>
                      ) : null}
                      <InterviewCalendarButton interview={interview} className="w-full" />
                    </div>
                  </div>
                  {interview.rescheduleProposal || proposingId === interview.id ? (
                    <div className="space-y-4 px-6 pb-6">
                      {interview.rescheduleProposal ? (
                        <InterviewRescheduleProposalPanel proposal={interview.rescheduleProposal} />
                      ) : null}
                      {proposingId === interview.id ? (
                        <InterviewRescheduleRequestForm
                          interviewId={interview.id}
                          onCancel={() => setProposingId(null)}
                          onSaved={refreshSchedule}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </article>
              ))
            : null}

          {!isLoading && result && result.pagination.lastPage > 1 ? (
            <nav
              aria-label={t("Interview pages")}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-4"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setIsLoading(true);
                  setPage((current) => Math.max(1, current - 1));
                }}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Previous")}
              </button>
              <span className="text-sm text-slate-600">
                {t("Page")} {result.pagination.currentPage} {t("of")} {result.pagination.lastPage}
              </span>
              <button
                type="button"
                disabled={page >= result.pagination.lastPage}
                onClick={() => {
                  setIsLoading(true);
                  setPage((current) => current + 1);
                }}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Next")}
              </button>
            </nav>
          ) : null}
        </section>
      </div>
      <ConfirmActionDialog
        isOpen={pendingDecline !== null}
        title={t("Decline interview?")}
        description={t("The employer will be notified. Your job application will stay active.")}
        confirmLabel={t("Decline interview")}
        tone="danger"
        onCancel={() => setPendingDecline(null)}
        onConfirm={async () => {
          const interview = pendingDecline;
          setPendingDecline(null);
          if (interview) await respond(interview.id, "decline");
        }}
      />
    </main>
  );
}
