"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { FollowedCompanies } from "@/features/jobs/presentation/components/FollowedCompanies";
import {DigestSchedule,nextDigest} from "@/features/jobs/presentation/components/DigestSchedule";
import {notificationPreferences} from "@/features/notifications/composition/notificationDependencies";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import {
  savedJobSearches,
  type SavedJobSearch,
} from "@/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";
import { publicationWindows, type EmploymentType } from "@/features/jobs/domain/entities/JobListing";

const fieldClass = "rounded-md border border-slate-300 px-3 py-2";

function SavedSearchEditor({ search, saving, onCancel, onSubmit }: {
  search: SavedJobSearch;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (search: SavedJobSearch, name: string, filters: SavedJobSearch["filters"]) => Promise<void>;
}) {
  const t = useJobBoardText();
  const { filters } = search;
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const number = (key: string) => value(key) ? Number(value(key)) : null;
    const low=number("salaryFloor"), high=number("salaryCap");
    if (low != null && high != null && low>high) {setInvalid(true);return;}
    setInvalid(false);
    const sort = value("sort");
    const workMode = value("workMode");
    void onSubmit(search, value("name"), {
      keyword: value("keyword") || null, location: value("location") || null, category: value("category") || null,
      ...((workMode === "hybrid" || workMode === "onsite" || workMode === "remote") && { workMode }),
      employmentTypes: (Object.keys(employmentTypeLabels) as EmploymentType[]).filter((type) => fields.has(type)),
      salaryFloor: number("salaryFloor"), salaryCap: number("salaryCap"),
      postedWithinDays: publicationWindows.find((days) => String(days) === value("postedWithinDays")) ?? null,
      ...(value("closingWithinDays") && { closingWithinDays: ([3, 7, 14] as const).find((days) => String(days) === value("closingWithinDays")) }),
      sort: sort === "closing_soon" || sort === "salary_desc" || sort === "relevance" ? sort : "newest",
    });
  }

  return (
    <form onSubmit={submit} className="w-full space-y-3 border-t border-slate-200 pt-4">
      {invalid && <p role="alert" className="text-red-700">{t("Minimum salary cannot exceed the salary ceiling.")}</p>}
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        {([ ["name", "Search name", search.name], ["keyword", "Search jobs", filters.keyword], ["location", "Location", filters.location], ["category", "Category", filters.category] ] as const).map(([key, label, value]) => (
          <label key={key} className="grid gap-1 text-sm">{t(label)}<input className={fieldClass} name={key} defaultValue={value ?? ""} required={key === "name"} maxLength={100} /></label>
        ))}
        {([ ["salaryFloor", "Desired minimum salary (THB / month)", filters.salaryFloor], ["salaryCap", "Salary ceiling (THB / month)", filters.salaryCap] ] as const).map(([key, label, value]) => (
          <label key={key} className="grid gap-1 text-sm">{t(label)}<input className={fieldClass} name={key} type="number" min={0} max={10_000_000} defaultValue={value ?? ""} /></label>
        ))}
        <label className="grid gap-1 text-sm">{t("Date posted")}<select name="postedWithinDays" defaultValue={filters.postedWithinDays ?? ""} className={fieldClass}>
          <option value="">{t("Any time")}</option>{publicationWindows.map((days) => <option key={days} value={days}>{t(`Last ${days} days`)}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">{t("Application deadline")}<select name="closingWithinDays" defaultValue={filters.closingWithinDays ?? ""} className={fieldClass}>
          <option value="">{t("Any time")}</option>{([3, 7, 14] as const).map((days) => <option key={days} value={days}>{t(`Next ${days} days`)}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">{t("Work mode")}<select name="workMode" defaultValue={filters.workMode ?? ""} className={fieldClass}>
          <option value="">{t("Any work mode")}</option><option value="onsite">{t("On-site")}</option>
            <option value="hybrid">{t("Hybrid")}</option>
            <option value="remote">{t("Remote")}</option>
        </select></label>
        <label className="grid gap-1 text-sm">{t("Sort by")}<select name="sort" defaultValue={filters.sort ?? "newest"} className={fieldClass}>
          <option value="newest">{t("Newest first")}</option><option value="salary_desc">{t("Highest salary")}</option>
            <option value="closing_soon">{t("Closing soon")}</option><option value="relevance">{t("Most relevant")}</option>
        </select></label>
        <fieldset className="flex flex-wrap gap-3 sm:col-span-2"><legend className="text-sm">{t("Job type")}</legend>
          {(Object.keys(employmentTypeLabels) as EmploymentType[]).map((type) => <label key={type} className="flex items-center gap-1 text-sm"><input name={type} type="checkbox" defaultChecked={filters.employmentTypes?.includes(type)} />{t(employmentTypeLabels[type])}</label>)}
        </fieldset>
      </fieldset>
      <div className="flex gap-3 text-sm"><button type="submit" disabled={saving} className="rounded-md bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-60">{t("Save changes")}</button><button disabled={saving} type="button" onClick={onCancel}>{t("Cancel")}</button></div>
    </form>
  );
}

function describeFilters({ filters }: SavedJobSearch, t: (text:string)=>string): string {
  const details = [
    filters.keyword,
    filters.workMode && t({onsite:"On-site",hybrid:"Hybrid",remote:"Remote"}[filters.workMode]),
    filters.closingWithinDays && t(`Next ${filters.closingWithinDays} days`),
    filters.location,
    ...(filters.employmentTypes ?? []).map((type) => employmentTypeLabels[type]),
    filters.category,
    filters.salaryCap == null ? null : `Up to ฿${filters.salaryCap.toLocaleString()}`,
    filters.salaryFloor == null ? null : `At least ฿${filters.salaryFloor.toLocaleString()}`,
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
  const [preferred,setPreferred]=useState("Asia/Bangkok");
  useEffect(()=>{void notificationPreferences.get().then(p=>{if(p?.timezone)setPreferred(p.timezone)}).catch(()=>{});},[]);
  const [editing, setEditing] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    savedJobSearches.list().then((results) => {
      if (active) setItems(results);
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : "Your saved searches could not be loaded.");
    });
    return () => { active = false; };
  }, [reload]);

  async function setDigest(search: SavedJobSearch, delivery?: NonNullable<SavedJobSearch["delivery"]>) {
    setSaving(true);
    setActionError(null);
    try {
      const updated = delivery ? await savedJobSearches.setDigest(search.id, true, delivery) : await savedJobSearches.setDigest(search.id, !search.digestEnabled);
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

  async function replace(search: SavedJobSearch, name: string, filters: SavedJobSearch["filters"]) {
    setSaving(true);
    setActionError(null);
    try {
      const updated = await savedJobSearches.replace(search.id, { name, filters });
      setItems((current) => current?.map((item) => item.id === updated.id ? updated : item) ?? null);
      setEditing(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Saved searches could not be updated. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold">{t("Saved searches")}</h1>
          <p className="mt-2 text-sm text-slate-600">{t("Choose when and where to receive new matches.")}</p>
        </header>
        {actionError ? <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-800">{actionError}</p> : null}
        {loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <p role="alert" className="text-rose-900">{loadError}</p>
            <button type="button" className="mt-3 font-semibold underline" onClick={() => { setLoadError(null); setReload((value) => value + 1); }}>{t("Try again")}</button>
          </div>
        ) : items === null ? <LoadingSkeleton label={t("Loading saved searches…")} shape="rows" /> : items.length === 0 ? (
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
                  <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{describeFilters(search, t)}</p>
                  <p className="mt-2 text-xs font-semibold text-slate-700" aria-live="polite">{search.digestEnabled ? t(search.delivery ? search.delivery.frequency : "Daily digest on") : t("Daily digest off")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <Link href={search.url} className="rounded-md bg-emerald-700 px-3 py-2 text-white hover:bg-emerald-800">{t("Open search")}</Link>
                  <button type="button" disabled={saving} aria-expanded={editing === search.id} onClick={() => setEditing(editing === search.id ? null : search.id)} className="rounded-md border border-slate-300 px-3 py-2">{t("Edit saved search")}</button>
                  <button type="button" disabled={saving} onClick={() => void setDigest(search)} className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50 disabled:opacity-60">
                    {t(search.digestEnabled ? "Turn off digest" : "Turn on digest")}
                  </button>
                  <button type="button" disabled={saving} onClick={() => setToRemove(search)} className="rounded-md px-3 py-2 text-rose-800 hover:bg-rose-50 disabled:opacity-60">{t("Remove")}</button>
                </div>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-emerald-800">{t("Delivery settings")}</summary>
                  <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={event => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    const frequency = fields.get("frequency");
                    const channel = fields.get("channel");
                    if(!nextDigest(String(fields.get("timezone")),String(fields.get("time")),String(frequency)))return;
                    void setDigest(search, { frequency: frequency === "instant" || frequency === "weekly" ? frequency : "daily",
                      channel: channel === "email" || channel === "both" ? channel : "in_app",
                      time: String(fields.get("time")), timezone: String(fields.get("timezone")) });
                  }}>
                    <DigestSchedule search={search} preferred={preferred} control={fieldClass}/>
                    <label className="grid">{t("Channel")}<select className={fieldClass} name="channel" defaultValue={search.delivery?.channel ?? "in_app"}>
                      {["in_app","email","both"].map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
                    <button type="submit" className="rounded bg-emerald-800 px-3 py-2 text-white" disabled={saving}>{t("Save and enable")}</button>
                  </form>
                  {search.lastDigestOn && <p>{t("Last digest")} · {search.lastDigestOn}</p>}
                  {Boolean(search.history?.length) && <ol aria-label={t("Digest history")} className="mt-2 text-slate-600">
                    {search.history?.map(entry => <li key={entry.at}>{new Date(entry.at).toLocaleString(undefined, {timeZone: search.delivery?.timezone ?? "Asia/Bangkok"})} · {t(entry.channel)} · {entry.count} {t("jobs")}</li>)}
                  </ol>}
                </details>
                {editing === search.id ? <SavedSearchEditor search={search} saving={saving} onCancel={() => setEditing(null)} onSubmit={replace} /> : null}
              </article>
            ))}
          </div>
        )}
        <FollowedCompanies />
      </div>
      <ConfirmActionDialog
        isOpen={toRemove !== null}
        title={t("Remove saved search?")}
        description={toRemove ? `Remove “${toRemove.name}” and stop its future digests.` : ""}
        confirmLabel={t("Remove search")}
        onCancel={() => setToRemove(null)}
        onConfirm={remove}
      />
    </main>
  );
}
