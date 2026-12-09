"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import {
  savedJobSearches,
  type SavedJobSearch,
} from "@/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";

function describeFilters({ filters }: SavedJobSearch): string {
  const details = [
    filters.keyword,
    filters.location,
    ...(filters.employmentTypes ?? []).map((type) => employmentTypeLabels[type]),
    filters.category,
    filters.salaryCap == null ? null : `Up to ฿${filters.salaryCap.toLocaleString()}`,
  ].filter(Boolean);
  return details.length ? details.join(" · ") : "All published jobs";
}

export default function SavedSearchesPage() {
  const t = useJobBoardText();
  const [items, setItems] = useState<SavedJobSearch[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toRemove, setToRemove] = useState<SavedJobSearch | null>(null);

  useEffect(() => {
    let active = true;
    savedJobSearches.list().then((results) => {
      if (active) setItems(results);
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : "Your saved searches could not be loaded.");
    });
    return () => { active = false; };
  }, [reload]);

  async function setDigest(search: SavedJobSearch) {
    setSaving(true);
    setActionError(null);
    try {
      const updated = await savedJobSearches.setDigest(search.id, !search.digestEnabled);
      setItems((current) => current?.map((item) => item.id === updated.id ? updated : item) ?? null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "This preference could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const search = toRemove;
    if (!search) return;
    setToRemove(null);
    setSaving(true);
    setActionError(null);
    try {
      await savedJobSearches.remove(search.id);
      setItems((current) => current?.filter((item) => item.id !== search.id) ?? null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The search could not be removed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold">{t("Saved searches")}</h1>
          <p className="mt-2 text-sm text-slate-600">{t("A daily digest appears in Notifications when new jobs match an enabled search.")}</p>
        </header>
        {actionError ? <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-800">{actionError}</p> : null}
        {loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <p role="alert" className="text-rose-900">{loadError}</p>
            <button type="button" className="mt-3 font-semibold underline" onClick={() => { setLoadError(null); setReload((value) => value + 1); }}>{t("Try again")}</button>
          </div>
        ) : items === null ? <p role="status" className="text-sm text-slate-600">{t("Loading saved searches…")}</p> : items.length === 0 ? (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6">
            <h2 className="font-bold">{t("No saved searches yet")}</h2>
            <Link href="/jobseeker/browse" className="mt-3 inline-block font-semibold text-emerald-800 underline">{t("Browse jobs")}</Link>
          </section>
        ) : (
          <div className="grid gap-3">
            {items.map((search) => (
              <article key={search.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="min-w-0">
                  <h2 className="font-bold [overflow-wrap:anywhere]">{search.name}</h2>
                  <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{describeFilters(search)}</p>
                  <p className="mt-2 text-xs font-semibold text-slate-700" aria-live="polite">{search.digestEnabled ? "Daily digest on" : "Daily digest off"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <Link href={search.url} className="rounded-md bg-emerald-700 px-3 py-2 text-white hover:bg-emerald-800">{t("Open search")}</Link>
                  <button type="button" disabled={saving} onClick={() => void setDigest(search)} className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50 disabled:opacity-60">
                    {search.digestEnabled ? "Turn off digest" : "Turn on digest"}
                  </button>
                  <button type="button" disabled={saving} onClick={() => setToRemove(search)} className="rounded-md px-3 py-2 text-rose-800 hover:bg-rose-50 disabled:opacity-60">{t("Remove")}</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      <ConfirmActionDialog
        isOpen={toRemove !== null}
        title="Remove saved search?"
        description={toRemove ? `Remove “${toRemove.name}” and stop its future digests.` : ""}
        confirmLabel="Remove search"
        onCancel={() => setToRemove(null)}
        onConfirm={remove}
      />
    </main>
  );
}
