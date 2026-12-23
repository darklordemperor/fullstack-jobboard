"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState } from "react";
import type { InterviewRescheduleDecision } from "@/features/interviews/application/dto/InterviewInput";
import type { Interview, InterviewStatus } from "@/features/interviews/domain/entities/Interview";
import { InterviewCalendarButton } from "./InterviewCalendarButton";
import { InterviewFeedbackPanel } from "./InterviewFeedbackPanel";
import { InterviewRescheduleProposalPanel } from "./InterviewRescheduleProposalPanel";
import { InterviewScheduleChange } from "./InterviewScheduleChange";
import { InterviewScheduleForm } from "./InterviewScheduleForm";
import { InterviewRubricPreview } from "./InterviewScorecard";

export const interviewStatusLabels: Record<InterviewStatus, string> = {
  scheduled: "Awaiting confirmation",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  declined: "Declined",
  no_show: "No-show",
};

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

interface EmployerInterviewCardProps {
  interview: Interview;
  isEditing: boolean;
  /** An interview on the page is being updated. */
  isUpdating: boolean;
  onEdit: (editing: boolean) => void;
  onSaved: () => void;
  onAction: (action: "cancel" | "complete" | "no-show") => void;
  onResolveProposal: (decision: InterviewRescheduleDecision) => void;
}

export function EmployerInterviewCard({ interview, isEditing, isUpdating, onEdit, onSaved, onAction, onResolveProposal }: EmployerInterviewCardProps) {
  const t = useJobBoardText();

  return (
    <article
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold">{interview.candidate.name}</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${badge(interview.status)}`}
            >
              {t(interviewStatusLabels[interview.status])}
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
                  disabled={isUpdating || isEditing}
                  onClick={() => onResolveProposal("accept")}
                  className="rounded-md bg-emerald-700 px-4 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {t("Accept proposed time")}
                </button>
                <button
                  type="button"
                  disabled={isUpdating || isEditing}
                  onClick={() => onResolveProposal("reject")}
                  className="rounded-md border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-white disabled:opacity-50"
                >
                  {t("Decline request")}
                </button>
              </div>
            ) : null}
          </InterviewRescheduleProposalPanel>
        </div>
      ) : null}

      {isEditing ? (
        <div className="mt-5">
          <InterviewScheduleForm
            interview={interview}
            onCancel={() => onEdit(false)}
            onSaved={onSaved}
          />
        </div>
      ) : null}

      {interview.status === "scheduled" || interview.status === "confirmed" ? (
        <div className="mt-5 flex flex-wrap gap-3">
          <InterviewCalendarButton interview={interview} />
          <button
            type="button"
            onClick={() => onEdit(true)}
            disabled={isUpdating}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t("Reschedule")}
          </button>
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onAction("cancel")}
            className="rounded-md border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {t("Cancel")}
          </button>
          <InterviewOutcomeActions
            interview={interview}
            disabled={isUpdating}
            onAction={onAction}
          />
        </div>
      ) : null}
    </article>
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
        className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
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
