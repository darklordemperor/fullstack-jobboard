"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function SaveJobButton({ isSaved, isPending, onToggle }: { isSaved: boolean; isPending: boolean; onToggle: () => void }) {
  const language = useJobSearchLanguage();

  return (
    <button
      type="button"
      disabled={isPending}
      aria-pressed={isSaved}
      onClick={onToggle}
      aria-label={isSaved ? jobSearchText(language, "Remove bookmark") : jobSearchText(language, "Save job")}
      className="flex size-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-emerald-200 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`size-5 ${isSaved ? "fill-emerald-600 stroke-emerald-600" : "fill-none stroke-current"}`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
    </button>
  );
}
