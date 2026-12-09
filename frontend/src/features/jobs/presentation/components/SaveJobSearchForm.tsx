"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  savedJobSearches,
  type SaveJobSearchInput,
} from "@/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository";

export function SaveJobSearchForm({ filters, initialOpen }: { filters: SaveJobSearchInput["filters"]; initialOpen: boolean }) {
  const language = useJobSearchLanguage();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    setNotice(null);
    setError(null);
    if (!name) {
      setError("Give this search a name.");
      return;
    }
    setSaving(true);
    try {
      await savedJobSearches.create({ name, filters, digestEnabled: fields.has("digestEnabled") });
      form.reset();
      setNotice("Search saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The search could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <details open={initialOpen || undefined} className="mt-5 border-t border-slate-200 pt-4">
      <summary className="cursor-pointer rounded-sm text-sm font-bold text-emerald-800 hover:underline">{jobSearchText(language, "Save this search")}</summary>
      <form onSubmit={save} className="mt-4 space-y-3 text-sm">
        <label className="block font-semibold">
          {jobSearchText(language, "Search name")}
          <input name="name" required maxLength={100} placeholder={jobSearchText(language, "e.g. Remote engineering")} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
        </label>
        <label className="flex items-start gap-2">
          <input className="mt-1 accent-emerald-700" type="checkbox" name="digestEnabled" />
          {jobSearchText(language, "Send a daily in-app digest for new matches")}
        </label>
        {notice ? <p role="status" className="font-semibold text-emerald-800">{jobSearchText(language, notice)}</p> : null}
        {error ? <p role="alert" className="text-rose-800">{jobSearchText(language, error, "The search could not be saved.")}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="rounded-md bg-emerald-700 px-3 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
            {saving ? jobSearchText(language, "Saving…") : jobSearchText(language, "Save search")}
          </button>
          <Link href="/jobseeker/saved-searches" className="font-semibold text-emerald-800 hover:underline">{jobSearchText(language, "View saved searches")}</Link>
        </div>
      </form>
    </details>
  );
}
