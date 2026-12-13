"use client";

import { useEffect, useState } from "react";
import { applicationAssignments } from "@/features/applications/composition/applicationDependencies";
import type { JobApplication } from "@/features/applications/domain/entities/JobApplication";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function BulkRecruiterAssignment({ applications, onAssigned }: {
  applications: JobApplication[];
  onAssigned: () => void;
}) {
  const t = useJobBoardText();
  const [assignees, setAssignees] = useState<{ id: number; name: string }[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [recruiter, setRecruiter] = useState("");
  const [busy, setBusy] = useState(false);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const [summary, setSummary] = useState<{ assigned: number; failed: string[] } | null>(null);
  const visible = applications.filter(({ id }) => selected.includes(id));

  useEffect(() => {
    let active = true;
    void applicationAssignments.list().then((items) => {
      if (active) setAssignees(items);
    }).catch(() => {
      if (active) setFailedToLoad(true);
    });
    return () => { active = false; };
  }, []);

  async function assign() {
    if (busy || !visible.length || !assignees.some((item) => item.id === Number(recruiter))) return;
    setBusy(true);
    setSummary(null);
    const failed: JobApplication[] = [];
    for (const application of visible) {
      try {
        await applicationAssignments.assign(application.id, Number(recruiter));
      } catch {
        failed.push(application);
      }
    }
    const assigned = visible.length - failed.length;
    setSelected(failed.map(({ id }) => id));
    setSummary({ assigned, failed: failed.map(({ applicant }) => applicant.name) });
    setBusy(false);
    if (assigned) onAssigned();
  }

  return (
    <details className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">{t("Assign multiple applicants")}</summary>
      {failedToLoad && <p role="alert">{t("Recruiters could not be loaded.")}</p>}
      <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); void assign(); }}>
        <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">{t("Applicants on this page")}</legend>
          {applications.map(({ id, applicant }) => (
            <label key={id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
                const checked = event.target.checked;
                setSelected((items) => checked ? [...items, id] : items.filter((item) => item !== id));
              }} /> {applicant.name} · {applicant.email}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {t("Recruiter")}
          <select value={recruiter} disabled={busy} onChange={(event) => setRecruiter(event.target.value)} className="rounded-md border border-slate-300 p-2">
            <option value="">{t("Choose a recruiter")}</option>
            {assignees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button type="submit" disabled={busy || !recruiter || !visible.length} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {busy ? t("Saving…") : t("Assign selected applicants")}
        </button>
      </form>
      {summary && <p role="status" className="mt-3 text-sm">{t("Assignments saved")} {summary.assigned} · {t("Failed assignments")} {summary.failed.length}</p>}
      {summary && summary.failed.length > 0 && <p className="mt-1 text-sm text-rose-800">{summary.failed.join(", ")}</p>}
    </details>
  );
}
