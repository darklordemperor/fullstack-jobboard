"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState, type FormEvent } from "react";
import {
  JobListingModerationRequestError,
  jobListingModeration,
} from "@/features/jobs/infrastructure/http/LaravelJobListingModerationRepository";
import { jobListingReportCategories } from "@/features/jobs/presentation/jobListingReportLabels";

export function ReportJobListingForm({ listingId }: { listingId: number }) {
  const language = useJobSearchLanguage();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const category = jobListingReportCategories.find((entry) => entry.value === data.get("category"));
    const details = String(data.get("details") ?? "").trim();
    if (!category || !details) {
      setError("Choose a reason and describe the issue.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await jobListingModeration.submit(listingId, { category: category.value, details });
      setConfirmation("Your report was submitted for review.");
    } catch (reason) {
      if (reason instanceof JobListingModerationRequestError && reason.status === 409) {
        setConfirmation("You have already reported this listing.");
      } else {
        setError(reason instanceof Error ? reason.message : "The report could not be sent.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <details className="mt-5 border-t border-slate-200 pt-4 text-sm">
      <summary className="cursor-pointer rounded-sm font-semibold text-slate-700 hover:text-slate-950">
        {jobSearchText(language, "Report this listing")}
      </summary>
      {confirmation ? (
        <p role="status" className="mt-3 rounded-md bg-emerald-50 p-3 text-emerald-900">{jobSearchText(language, confirmation)}</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <p className="text-slate-600">{jobSearchText(language, "Only the moderation team can see your report.")}</p>
          <label className="block font-semibold">
            {jobSearchText(language, "Report reason")}
            <select name="category" required defaultValue="" className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2 font-normal">
              <option value="" disabled>{jobSearchText(language, "Choose a reason")}</option>
              {jobListingReportCategories.map(({ value, label }) => <option key={value} value={value}>{jobSearchText(language, label)}</option>)}
            </select>
          </label>
          <label className="block font-semibold">
            {jobSearchText(language, "Describe the issue")}
            <textarea name="details" required maxLength={2000} rows={4} className="mt-1 w-full resize-y rounded-md border border-slate-300 p-2 font-normal" />
          </label>
          {error ? <p role="alert" className="text-rose-800">{jobSearchText(language, error, "The report could not be sent.")}</p> : null}
          <button type="submit" disabled={isSubmitting} className="rounded-md border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50 disabled:opacity-60">
            {isSubmitting ? jobSearchText(language, "Sending…") : jobSearchText(language, "Send report")}
          </button>
        </form>
      )}
    </details>
  );
}
