"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { InterviewFeedbackPanel } from "@/features/interviews/presentation/components/InterviewFeedbackPanel";
import { InterviewRubricPreview } from "@/features/interviews/presentation/components/InterviewScorecard";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import type { InterviewRescheduleDecision } from "@/features/interviews/application/dto/InterviewInput";
import { InterviewRequestError } from "@/features/interviews/application/errors/InterviewRequestError";
import {
  cancelInterview,
  completeInterview,
  listEmployerInterviews,
  markInterviewNoShow,
  resolveInterviewReschedule,
} from "@/features/interviews/composition/interviewDependencies";
import type { Interview, InterviewPage, InterviewStatus } from "@/features/interviews/domain/entities/Interview";
import { InterviewCalendarButton } from "@/features/interviews/presentation/components/InterviewCalendarButton";
import { InterviewScheduleChange } from "@/features/interviews/presentation/components/InterviewScheduleChange";
import { InterviewRescheduleProposalPanel } from "@/features/interviews/presentation/components/InterviewRescheduleProposalPanel";
import { InterviewScheduleForm } from "@/features/interviews/presentation/components/InterviewScheduleForm";

const labels: Record<InterviewStatus, string> = {
  scheduled: "Awaiting confirmation",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  declined: "Declined",
  no_show: "No-show",
};

const interviewActions = {
  cancel: {
    title: "Cancel scheduled interview?",
    description: "The candidate will be notified that the interview is cancelled.",
    label: "Cancel interview",
    tone: "danger",
    useCase: cancelInterview,
  },
  complete: {
    title: "Mark interview completed?",
    description: "Record that the candidate attended and the interview is complete.",
    label: "Mark completed",
    tone: "primary",
    useCase: completeInterview,
  },
  "no-show": {
    title: "Mark interview as a no-show?",
    description: "The candidate will be notified. Their job application will stay in its current stage.",
    label: "Mark no-show",
    tone: "danger",
    useCase: markInterviewNoShow,
  },
} as const;

function badge(status: InterviewStatus): string {
  if (status === "confirmed") return "bg-emerald-100 text-emerald-800";
  if (status === "scheduled") return "bg-amber-100 text-amber-800";
  if (status === "cancelled" || status === "declined" || status === "no_show") return "bg-rose-100 text-rose-800";
  return "bg-slate-100 text-slate-700";
}

function localTime(interview: Interview, date = interview.scheduledAt): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: interview.timezone,
  }).format(new Date(date));
}

export default function EmployerInterviewsPage() {
  const t = useJobBoardText();
  const [status, setStatus] = useState<InterviewStatus | undefined>();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<InterviewPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [pendingAction, setPendingAction] = useState<{
    interview: Interview;
    action: keyof typeof interviewActions;
  } | null>(null);

  useEffect(() => {
    let active = true;
    listEmployerInterviews
      .execute({ status, page, perPage: 10 })
      .then((response) => {
        if (active) {
          setResult(response);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError("Interviews could not be loaded.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, reloadToken, status]);

  const runAction = async (interviewId: number, update: () => Promise<Interview>): Promise<void> => {
    setUpdatingId(interviewId);
    setError(null);
    try {
      await update();
      setEditingId(null);
      setIsLoading(true);
      setReloadToken((token) => token + 1);
    } catch (caught) {
      setError(
        caught instanceof InterviewRequestError
          ? caught.message
          : "The interview could not be updated.",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const resolveProposal = (interview: Interview, decision: InterviewRescheduleDecision): void => {
    const proposal = interview.rescheduleProposal;
    if (proposal) {
      void runAction(interview.id, () => resolveInterviewReschedule.execute(interview.id, proposal.id, decision));
    }
  };

  const filter = (next?: InterviewStatus): void => {
    if (status === next && page === 1) return;
    setEditingId(null);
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
  const dialog = interviewActions[pendingAction?.action ?? "complete"];

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold text-emerald-700">{t("Hiring operations")}</p>
            <h1 className="mt-1 text-3xl font-bold">{t("Interview schedule")}</h1>
            <p className="mt-2 text-sm text-slate-500">
              {t("Manage candidate meetings, respond to reschedule requests, and download calendar invites.")}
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
              href="/employer/jobs"
              className="whitespace-nowrap rounded-md bg-slate-950 px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-slate-800"
            >
              {t("Job listings")}
            </Link>
          </div>
        </header>

        {counts.total > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {([
              ["All interviews", counts.total, undefined],
              ["Pending confirm", counts.scheduled, "scheduled"],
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
            ? [1, 2, 3].map((item) => (
                <div key={item} className="h-52 animate-pulse rounded-xl bg-white shadow-sm" />
              ))
            : null}
          {!isLoading && result?.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h2 className="text-xl font-bold">{t("No interviews found")}</h2>
              <p className="mt-2 text-sm text-slate-500">
                {t("Shortlist a candidate from a job's applicant pipeline, then schedule the first conversation.")}
              </p>
            </div>
          ) : null}

          {!isLoading && result
            ? result.items.map((interview) => (
                <article
                  key={interview.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-xl font-bold">{interview.candidate.name}</h2>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${badge(interview.status)}`}
                        >
                          {t(labels[interview.status])}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-emerald-700">
                        {interview.jobListing.title}
                      </p>
                      {interview.noShowAt ? (
                        <p className="mt-2 text-sm text-slate-600">
                          {t("Outcome recorded")} <time dateTime={interview.noShowAt}>{localTime(interview, interview.noShowAt)}</time>
                        </p>
                      ) : null}
                      <a
                        href={`mailto:${interview.candidate.email}`}
                        className="mt-1 block text-sm text-slate-500 hover:underline"
                      >
                        {interview.candidate.email}
                      </a>
                    </div>
                    <div className="rounded-lg bg-slate-950 px-5 py-4 text-white lg:min-w-72">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                        {t("Scheduled")}
                      </p>
                      <p className="mt-1 font-bold">{localTime(interview)}</p>
                      <p className="mt-1 text-xs text-slate-300">
                        {interview.timezone} · {interview.durationMinutes} {t("minutes")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {t("Location")}
                      </p>
                      <p className="mt-1 break-all text-sm text-slate-700">{interview.location}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {t("Candidate notes")}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {interview.notes || "No preparation notes."}
                      </p>
                    </div>
                  </div>

                  {interview.status === "completed" && <InterviewFeedbackPanel interviewId={interview.id} />}
                  {(interview.status === "scheduled" || interview.status === "confirmed") && <InterviewRubricPreview interviewId={interview.id} />}

                  {interview.previousSlot || interview.status === "cancelled" || interview.status === "declined" ? (
                    <div className="mt-5">
                      <InterviewScheduleChange interview={interview} />
                      {interview.status === "cancelled" || interview.status === "declined" ? (
                        <InterviewCalendarButton interview={interview} className="mt-3" />
                      ) : null}
                    </div>
                  ) : null}

                  {interview.rescheduleProposal ? (
                    <div className="mt-5">
                      <InterviewRescheduleProposalPanel proposal={interview.rescheduleProposal}>
                        {interview.rescheduleProposal.status === "pending" ? (
                          <div className="mt-3 flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={updatingId !== null || editingId === interview.id}
                              onClick={() => resolveProposal(interview, "accept")}
                              className="rounded-md bg-emerald-700 px-4 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              {t("Accept proposed time")}
                            </button>
                            <button
                              type="button"
                              disabled={updatingId !== null || editingId === interview.id}
                              onClick={() => resolveProposal(interview, "reject")}
                              className="rounded-md border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-white disabled:opacity-50"
                            >
                              {t("Decline request")}
                            </button>
                          </div>
                        ) : null}
                      </InterviewRescheduleProposalPanel>
                    </div>
                  ) : null}

                  {editingId === interview.id ? (
                    <div className="mt-5">
                      <InterviewScheduleForm
                        interview={interview}
                        onCancel={() => setEditingId(null)}
                        onSaved={() => {
                          setEditingId(null);
                          setIsLoading(true);
                          setReloadToken((token) => token + 1);
                        }}
                      />
                    </div>
                  ) : null}

                  {interview.status === "scheduled" || interview.status === "confirmed" ? (
                    <div className="mt-5 flex flex-wrap gap-3">
                      <InterviewCalendarButton interview={interview} />
                      <button
                        type="button"
                        onClick={() => setEditingId(interview.id)}
                        disabled={updatingId !== null}
                        className="rounded-md border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {t("Reschedule")}
                      </button>
                      <button
                        type="button"
                        disabled={updatingId !== null}
                        onClick={() => setPendingAction({ interview, action: "cancel" })}
                        className="rounded-md border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {t("Cancel")}
                      </button>
                      <InterviewOutcomeActions
                        interview={interview}
                        disabled={updatingId !== null}
                        onAction={(action) => setPendingAction({ interview, action })}
                      />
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
        isOpen={pendingAction !== null}
        title={dialog.title}
        description={pendingAction ? `${pendingAction.interview.candidate.name} · ${pendingAction.interview.jobListing.title}. ${dialog.description}` : dialog.description}
        confirmLabel={t(dialog.label)}
        tone={dialog.tone}
        onCancel={() => setPendingAction(null)}
        onConfirm={async () => {
          const target = pendingAction;
          setPendingAction(null);
          if (target) {
            const update = interviewActions[target.action].useCase;
            await runAction(target.interview.id, () => update.execute(target.interview.id));
          }
        }}
      />
    </main>
  );
}

function InterviewOutcomeActions({ interview, disabled, onAction }: {
  interview: Interview;
  disabled: boolean;
  onAction: (action: "complete" | "no-show") => void;
}) {
  const t = useJobBoardText();
  const { status, endsAt, canRecordOutcome } = interview;
  const [observedEnd, setObservedEnd] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "confirmed" || canRecordOutcome) return;

    const end = Date.parse(endsAt);
    if (!Number.isFinite(end)) return;
    let timer: number;
    const checkEnd = () => {
      const remaining = end - Date.now();
      if (remaining <= 0) {
        setObservedEnd(endsAt);
      } else {
        timer = window.setTimeout(checkEnd, Math.min(remaining, 2_147_483_647));
      }
    };
    timer = window.setTimeout(checkEnd, 0);

    return () => window.clearTimeout(timer);
  }, [canRecordOutcome, endsAt, status]);

  if (status !== "confirmed" || (!canRecordOutcome && observedEnd !== endsAt)) return null;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onAction("complete")}
        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {t("Mark completed")}
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onAction("no-show")}
        className="rounded-md border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
      >
        {t("Mark no-show")}
      </button>
    </>
  );
}
