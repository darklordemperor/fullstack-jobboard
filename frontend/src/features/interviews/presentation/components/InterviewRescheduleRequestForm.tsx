"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState, type FormEvent } from "react";
import { InterviewRequestError } from "@/features/interviews/application/errors/InterviewRequestError";
import { proposeInterviewReschedule } from "@/features/interviews/composition/interviewDependencies";

export function InterviewRescheduleRequestForm({
  interviewId,
  onCancel,
  onSaved,
}: {
  interviewId: number;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useJobBoardText();
  const [dateTime, setDateTime] = useState("");
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const proposedTime = new Date(dateTime);
    if (Number.isNaN(proposedTime.getTime()) || proposedTime.getTime() <= Date.now()) {
      setError("Choose a date and time in the future.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await proposeInterviewReschedule.execute(interviewId, {
        scheduledAt: proposedTime.toISOString(),
        timezone,
        reason: reason.trim() || null,
      });
      onSaved();
    } catch (caught) {
      setError(caught instanceof InterviewRequestError ? caught.message : "The reschedule request could not be sent.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
      <fieldset disabled={isSaving} className="min-w-0 space-y-3">
        <label className="block font-semibold text-slate-700">
          {t("Proposed date and time")}
          <input
            type="datetime-local"
            required
            value={dateTime}
            onChange={(event) => setDateTime(event.target.value)}
            className="mt-1 block min-w-0 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          />
        </label>
        <p className="text-slate-600">{t("Time zone")} {timezone}</p>
        <label className="block font-semibold text-slate-700">
          {t("Reason (optional)")}
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            rows={3}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        {error ? <p role="alert" className="font-semibold text-rose-700">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="rounded-md bg-emerald-700 px-4 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
            {isSaving ? t("Sending…") : t("Send reschedule request")}
          </button>
          <button type="button" onClick={onCancel} className="rounded-md border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-white">
            {t("Cancel")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
