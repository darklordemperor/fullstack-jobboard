"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getJobListing } from "@/features/jobs/composition/jobDependencies";
import type { JobListingDetails } from "@/features/jobs/domain/entities/JobListing";
import { employmentTypeLabels, formatSalary } from "@/features/jobs/presentation/jobListingPresentation";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { formatJobDate } from "@/infrastructure/localization/jobSearchLanguage";

type Result = JobListingDetails | "missing" | "error";

function failure(error: unknown): Result {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status === 404 || status === 410 ? "missing" : "error";
}

export function SavedJobsComparison({ ids, onRemove }: { ids: number[]; onRemove: (id: number) => void }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [results, setResults] = useState<Record<number, Result | undefined>>({});
  const key = ids.join(",");
  const requests = useRef(new Map<number, Promise<Result>>());
  function load(id: number) {
    if (requests.current.has(id)) return;
    const request = getJobListing.execute(id).catch(failure);
    requests.current.set(id, request);
    void request.then(item => {
      if (requests.current.get(id) === request) setResults(previous => ({ ...previous, [id]: item }));
    });
  }
  useEffect(() => {
    const selected = key.split(",").filter(Boolean).map(Number);
    for (const id of requests.current.keys()) if (!selected.includes(id)) requests.current.delete(id);
    selected.forEach(load);
  }, [key]);

  function header(id: number) {
    const item = results[id];
    if (!item) return <span role="status">{t("Loading job listings")}</span>;
    if (item === "missing") return <>{t("Job listing unavailable")} <button className="underline" onClick={() => onRemove(id)}>{t("Remove from comparison")}</button></>;
    if (item === "error") return <>{t("Could not load this job")} <button className="underline" onClick={() => { requests.current.delete(id); setResults(previous => ({ ...previous, [id]: undefined })); load(id); }}>{t("Retry")}</button></>;
    return <Link className="text-emerald-800 underline" href={`/jobseeker/browse/${id}`}>{item.title}</Link>;
  }
  const rows = [
    ["Monthly salary", (job: JobListingDetails) => `${formatSalary(job.salary.minimum, job.salary.currency, language)} – ${formatSalary(job.salary.maximum, job.salary.currency, language)}`],
    ["Location", (job: JobListingDetails) => job.location],
    ["Employment type", (job: JobListingDetails) => t(employmentTypeLabels[job.employmentType])],
    ["Work mode", (job: JobListingDetails) => job.workMode ? t({ onsite:"On-site", hybrid:"Hybrid", remote:"Remote" }[job.workMode]) : "—"],
    ["Application deadline", (job: JobListingDetails) => job.applicationDeadline ? formatJobDate(job.applicationDeadline, language, true) : "—"],
  ] as const;

  return (
    <section aria-labelledby="saved-jobs-comparison" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="saved-jobs-comparison" className="font-bold">{t("Compare saved jobs")} ({ids.length}/3)</h2>
      {!ids.length ? <p className="text-sm text-slate-600">{t("Select up to three saved jobs to compare.")}</p> : (
        <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm" aria-labelledby="saved-jobs-comparison">
          <thead><tr><td />{ids.map(id => <th key={id} scope="col" className="min-w-36 p-2">{header(id)}</th>)}</tr></thead>
          <tbody>{rows.map(([label, show]) => <tr key={label} className="border-t border-slate-100"><th scope="row" className="p-2">{t(label)}</th>{ids.map(id => { const job = results[id]; return <td key={id} className="p-2">{typeof job === "object" ? show(job) : "—"}</td>; })}</tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}
