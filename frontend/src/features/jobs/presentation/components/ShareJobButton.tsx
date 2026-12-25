"use client";

import { useState } from "react";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function ShareJobButton({ listingId, title }: { listingId: number; title: string }) {
  const language = useJobSearchLanguage();
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  async function share() {
    const url = `${window.location.origin}/jobs/${listingId}`;
    setCopied(false);
    setLink(null);

    // Phones and tablets have a useful share menu. On a computer, copying is quicker.
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setLink(url);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void share()}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-emerald-200 hover:text-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
        </svg>
        {jobSearchText(language, "Share this job")}
      </button>
      <p aria-live="polite" className="text-center text-sm font-semibold text-emerald-800">
        {copied && <span className="mt-2 block">{jobSearchText(language, "Link copied")}</span>}
      </p>
      {link && (
        <label className="mt-2 block text-sm font-semibold text-slate-700">
          {jobSearchText(language, "Copy this link")}
          <input
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900"
          />
        </label>
      )}
    </div>
  );
}
