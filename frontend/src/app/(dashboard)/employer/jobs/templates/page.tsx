"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { jobListingTemplates, type JobListingTemplate } from "@/features/employer/infrastructure/http/LaravelJobListingTemplates";

const control = "min-h-11 rounded-md border border-slate-300 px-3 text-sm disabled:opacity-60";
type TemplateDraft = Awaited<ReturnType<typeof jobListingTemplates.draft>>;

export default function JobListingTemplatesPage() {
  const t = useJobBoardText();
  const [items, setItems] = useState<JobListingTemplate[] | null>(null);
  const [selected, setSelected] = useState<JobListingTemplate | null>(null);
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    jobListingTemplates.list(controller.signal).then(setItems).catch(() => {
      if (!controller.signal.aborted) setError("Templates could not be loaded.");
    });
    return () => controller.abort();
  }, []);

  async function run(operation: () => Promise<void>, failure: string) {
    setBusy(true);
    setError("");
    try { await operation(); } catch { setError(failure); } finally { setBusy(false); }
  }

  function preview(template: JobListingTemplate) {
    void run(async () => {
      setDraft(await jobListingTemplates.draft(template.id));
      setName(template.name);
      setSelected(template);
    }, "This template could not be opened.");
  }

  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !name.trim()) return;
    const renamed = { ...selected, name: name.trim() };
    void run(async () => {
      await jobListingTemplates.rename(renamed.id, renamed.name);
      setItems((previous) => previous?.map((item) => item.id === renamed.id ? renamed : item) ?? []);
      setSelected(renamed);
    }, "The template could not be renamed. Check that the name is available.");
  }

  async function remove() {
    setDeleting(false);
    if (!selected) return;
    await run(async () => {
      await jobListingTemplates.remove(selected.id);
      setItems((previous) => previous?.filter((item) => item.id !== selected.id) ?? []);
      setSelected(null);
      setDraft(null);
    }, "The template could not be deleted.");
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <Link href="/employer/jobs/new" className="font-semibold text-emerald-800 underline">{t("Back to create listing")}</Link>
      <h1 className="text-2xl font-bold">{t("Manage job listing templates")}</h1>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {!items && !error && <LoadingSkeleton label={t("Loading templates…")} shape="rows" />}
      {items?.length === 0 && <p>{t("Save a template from an existing listing preview.")}</p>}
      <ul className="divide-y divide-slate-200">
        {items?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
            <button type="button" disabled={busy} onClick={() => preview(item)} className={control}>{t("Preview")} <span className="sr-only">{item.name}</span></button>
          </li>
        ))}
      </ul>
      {selected && draft && (
        <section aria-label={t("Template preview")} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold">{draft.title}</h2>
          <p className="text-sm">{draft.location} · {draft.category} · {draft.employmentType} {draft.workMode}</p>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{draft.description}</p>
          <form onSubmit={rename} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-semibold">{t("Template name")}
              <input className={control} required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <button type="submit" disabled={busy || name.trim() === selected.name} className={control}>{t("Rename template")}</button>
            <button type="button" disabled={busy} onClick={() => setDeleting(true)} className={`${control} text-rose-800`}>{t("Delete template")}</button>
          </form>
        </section>
      )}
      <ConfirmActionDialog isOpen={deleting} title={t("Delete this template?")} description={t("Existing drafts and published jobs keep their details.")} confirmLabel={t("Delete template")} onCancel={() => setDeleting(false)} onConfirm={remove} />
    </main>
  );
}
