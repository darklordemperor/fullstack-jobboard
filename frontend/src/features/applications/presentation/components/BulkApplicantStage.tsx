"use client";

import { useState } from "react";
import { updateJobApplicationStatus } from "@/features/applications/composition/applicationDependencies";
import type { JobApplication } from "@/features/applications/domain/entities/JobApplication";
import { employerApplicationTransitions } from "@/features/applications/presentation/employerApplicationTransitions";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function BulkApplicantStage({ applications, onMoved }: { applications: JobApplication[]; onMoved: () => void }) {
  const t = useJobBoardText();
  const [selected, setSelected] = useState<number[]>([]);
  const [stage, setStage] = useState<"reviewing" | "shortlisted">("reviewing");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ moved: number; failed: JobApplication[] } | null>(null);
  const targets = applications.filter((item) => selected.includes(item.id));

  async function move() {
    if (busy || !targets.length) return;
    setBusy(true);
    const failed: JobApplication[] = [];
    for (const item of targets) {
      if (!employerApplicationTransitions[item.status].includes(stage)) {
        failed.push(item);
        continue;
      }
      try {
        await updateJobApplicationStatus.execute(item.id, stage);
      } catch {
        failed.push(item);
      }
    }
    const moved = targets.length - failed.length;
    setResult({ moved, failed });
    setSelected(failed.map((item) => item.id));
    setBusy(false);
    if (moved) onMoved();
  }

  return (
    <details className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">{t("Move multiple applicants")}</summary>
      <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); void move(); }}>
        <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
          <legend className="text-sm font-semibold">{t("Applicants on this page")}</legend>
          {applications.map(({ id, applicant }) => <label key={id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" aria-label={`${applicant.name} (${applicant.email})`} checked={selected.includes(id)} onChange={(event) => {
              const checked = event.target.checked;
              setSelected((ids) => checked ? [...ids, id] : ids.filter((value) => value !== id));
            }} />{applicant.name}<span aria-hidden="true" className="text-slate-600">#{id}</span>
          </label>)}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">{t("Destination stage")}<select className="rounded-md border border-slate-300 p-2" value={stage} disabled={busy} onChange={(event) => setStage(event.target.value === "shortlisted" ? "shortlisted" : "reviewing")}>
          <option value="reviewing">{t("Reviewing")}</option><option value="shortlisted">{t("Shortlisted")}</option>
        </select></label>
        <button type="submit" disabled={busy || !targets.length} className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{t("Move selected applicants")}</button>
      </form>
      {result ? <p role="status" className="mt-3 text-sm">{t("Applicants moved")} {result.moved} · {t("Could not move")} {result.failed.length}</p> : null}
      {result?.failed.length ? <ul className="text-sm text-rose-800">{result.failed.map(({ id, applicant }) => <li key={id}>{applicant.name} #{id}</li>)}</ul> : null}
    </details>
  );
}
