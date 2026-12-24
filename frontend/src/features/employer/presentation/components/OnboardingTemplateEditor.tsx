"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { onboardingTemplate, type OnboardingTemplateTask } from "@/features/employer/infrastructure/http/LaravelOnboardingTemplateRepository";

type TaskRow = OnboardingTemplateTask & { key: number };
const fieldClass = "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5";
const buttonClass = "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold text-emerald-800 disabled:opacity-60";

export function OnboardingTemplateEditor() {
  const t = useJobBoardText();
  const [rows, setRows] = useState<TaskRow[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");
  const nextKey = useRef(0);

  useEffect(() => {
    const abort = new AbortController();
    onboardingTemplate.get(abort.signal).then((tasks) => {
      if (!abort.signal.aborted) setRows(tasks.map((task) => ({ ...task, key: nextKey.current++ })));
    }).catch(() => {
      if (!abort.signal.aborted) setLoadError(true);
    });
    return () => abort.abort();
  }, [retry]);

  function change(key: number, patch: Partial<OnboardingTemplateTask>) {
    setNotice("");
    setRows((previous) => previous?.map((task) => task.key === key ? { ...task, ...patch } : task) ?? null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rows) return;
    setSaving(true);
    setNotice("");
    setSaveError("");
    try {
      const tasks = await onboardingTemplate.save(rows.map(({ title, responsible, daysAfterAcceptance }) => ({ title: title.trim(), responsible, daysAfterAcceptance })));
      setRows(tasks.map((task, index) => ({ ...task, key: rows[index].key })));
      setNotice("Onboarding template saved.");
    } catch {
      setSaveError("The template could not be saved. Check the task titles and due dates, then try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="onboarding-template-title" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 id="onboarding-template-title" className="text-lg font-bold">{t("Onboarding template")}</h2>
      <p className="text-sm text-slate-600">{t("These tasks apply to job offers accepted after you save the template.")}</p>
      {!rows && !loadError && <LoadingSkeleton label={t("Loading onboarding template…")} shape="rows" />}
      {loadError && <div className="space-y-2">
        <p role="alert">{t("The onboarding template could not be loaded.")}</p>
        <button type="button" className={buttonClass} onClick={() => { setLoadError(false); setRetry((value) => value + 1); }}>{t("Try again")}</button>
      </div>}
      {rows && <form onSubmit={save}>
        <fieldset disabled={saving} className="space-y-3">
          <legend className="sr-only">{t("Tasks for future hires")}</legend>
          {rows.map((row, index) => (
            <fieldset key={row.key} className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
              <legend className="px-1 text-sm font-bold">{t("Task")} {index + 1}</legend>
              <label className="text-sm">{t("Title")}
                <input value={row.title} className={fieldClass} required pattern=".*\S.*" maxLength={255} onChange={(event) => change(row.key, { title: event.target.value })} />
              </label>
              <label className="text-sm">{t("Assigned to")}
                <select className={fieldClass} value={row.responsible} onChange={(event) => change(row.key, { responsible: event.target.value === "employer" ? "employer" : "jobseeker" })}>
                  <option value="employer">{t("Employer")}</option>
                  <option value="jobseeker">{t("Candidate")}</option>
                </select>
              </label>
              <label className="text-sm">{t("Days after acceptance")}
                <input className={fieldClass} type="number" min={0} max={90} required value={Number.isNaN(row.daysAfterAcceptance) ? "" : row.daysAfterAcceptance} onChange={(event) => change(row.key, { daysAfterAcceptance: event.target.valueAsNumber })} />
              </label>
              <button type="button" className={buttonClass} disabled={rows.length === 1} aria-label={`Remove task ${index + 1}`} onClick={() => { setNotice(""); setRows(rows.filter((task) => task.key !== row.key)); }}>{t("Remove")}</button>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={buttonClass} disabled={rows.length === 12} onClick={() => {
              setNotice("");
              setRows([...rows, { key: nextKey.current++, title: "", responsible: "employer", daysAfterAcceptance: 0 }]);
            }}>{t("Add task")}</button>
            <button type="submit" className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-60">{t("Save template")}</button>
          </div>
        </fieldset>
      </form>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {saveError && <p role="alert" className="text-sm text-rose-800">{saveError}</p>}
    </section>
  );
}
