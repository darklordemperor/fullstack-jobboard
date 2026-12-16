"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState, type FormEvent } from "react";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import { sendJobOffer } from "@/features/applications/composition/applicationDependencies";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import Link from "next/link";

function defaultDeadline(): string {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function SendJobOfferForm({ applicationId, onSent }: { applicationId: number; onSent: () => void }) {
  const t = useJobBoardText();
  const [isOpen, setIsOpen] = useState(false);
  const workspace = useRecruitingWorkspace();
  const [terms, setTerms] = useState("");
  const [deadline, setDeadline] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!terms.trim()) {
      setError("Enter the offer terms before sending.");
      return;
    }
    const expiresAt = new Date(deadline);
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      setError("Choose a response deadline in the future.");
      return;
    }

    setError(null);
    setIsSending(true);
    try {
      await sendJobOffer.execute(applicationId, terms, expiresAt.toISOString());
      onSent();
    } catch (caught) {
      setError(caught instanceof JobApplicationRequestError
        ? (caught.fieldErrors.terms?.[0] ?? caught.fieldErrors.expiresAt?.[0] ?? caught.message)
        : "The job offer could not be sent.");
    } finally {
      setIsSending(false);
    }
  }

  if (workspace) return <Link className="font-semibold text-emerald-800 underline" href={`/employer/applications/${applicationId}`}>{t("Open offer approval")}</Link>;
  if (!isOpen) {
    return (
      <button type="button" onClick={() => { setDeadline((value) => value || defaultDeadline()); setIsOpen(true); }} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">
        {t("Create job offer")}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <fieldset disabled={isSending} className="min-w-0 space-y-3">
        <label className="block font-bold text-slate-900">
          {t("Offer terms")}
          <textarea
            required
            rows={4}
            maxLength={3000}
            value={terms}
            onChange={(event) => setTerms(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        <p className="text-slate-700">{t("Include the compensation, proposed start date, and any conditions the applicant should review.")}</p>
        <label className="block font-bold text-slate-900">
          {t("Response deadline")}
          <input
            type="datetime-local"
            required
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            className="mt-1 block min-w-0 w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        <p className="text-slate-700">{t("Time zone")} {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
        {error ? <p role="alert" className="font-semibold text-rose-700">{error}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="rounded-md bg-emerald-700 px-4 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
            {isSending ? t("Sending…") : t("Send job offer")}
          </button>
          <button type="button" onClick={() => { setIsOpen(false); setError(null); }} className="rounded-md border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-white">
            {t("Cancel")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
