"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { saveCsv } from "@/components/ui/reportPeriod";
import { importJobListings, type JobImport, type JobImportRow } from "@/features/employer/infrastructure/http/importJobListings";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const template = [
  "Title,Description,Location,Job type,Work mode,Category,Minimum salary,Maximum salary,Openings,Closing date",
  '"Example: Baker","Write at least 50 letters about the work, the team and what you expect.",Bangkok,Full time,On-site,Food,20000,25000,2,',
].join("\r\n");

const rules: Record<JobImportRow["errors"][number], string> = {
  title: "Title: required, up to 150 characters",
  description: "Description: 50 to 20,000 characters",
  location: "Location: required, up to 100 characters",
  employmentType: "Job type: Full time, Part time, Contract, Internship, Temporary or Remote",
  workMode: "Work mode: On-site, Hybrid, Remote or empty",
  category: "Category: required, up to 100 characters",
  salaryMinimum: "Minimum salary: a whole number up to 10,000,000",
  salaryMaximum: "Maximum salary: a whole number, not below the minimum",
  hiringTarget: "Openings: a whole number from 1, or empty",
  applicationDeadline: "Closing date: today or later, such as 2027-01-31 or 31/1/2027, or empty",
};

export function JobListingImport() {
  const t = useJobBoardText();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<JobImport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(chosen: File, save: boolean) {
    setBusy(true);
    setError("");
    try {
      setResult(await importJobListings(chosen, save));
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : "");
    }
    setBusy(false);
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    // Choosing the same file again after correcting it must check it again.
    event.target.value = "";
    if (!chosen) return;
    setFile(chosen);
    setResult(null);
    void send(chosen, false);
  }

  const wrong = result?.rows.filter(({ errors }) => errors.length > 0).length ?? 0;
  const jobs = result?.rows.length ?? 0;

  if (result && result.saved > 0) {
    return (
      <section role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
        <p className="font-bold">{t("Drafts saved")}: {result.saved}</p>
        <p className="mt-1 text-sm">{t("Nothing is public yet. Review and publish each draft from your job listings.")}</p>
        <Link href="/employer/jobs" className="mt-3 inline-block font-semibold text-emerald-800 underline">{t("Open job listings")}</Link>
      </section>
    );
  }

  return (
    <>
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm text-slate-700">{t("Fill in the template in Excel or Google Sheets and save it as CSV. A file can hold 100 jobs. You see every job here before anything is saved.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          {/* The first character tells Excel that the file is UTF-8, so Thai text stays readable. */}
          <button type="button" onClick={() => saveCsv(`\uFEFF${template}`, "jobs-template.csv")} className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-bold">{t("Download template")}</button>
          <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-md bg-emerald-700 px-4 text-sm font-bold text-white focus-within:ring-4 focus-within:ring-emerald-200 ${busy ? "opacity-60" : ""}`}>
            {t("Choose CSV file")}
            <input type="file" accept=".csv,text/csv" disabled={busy} onChange={choose} className="sr-only" />
          </label>
          <span aria-live="polite" className="text-sm text-slate-600 [overflow-wrap:anywhere]">{busy ? t("Checking the file…") : file?.name}</span>
        </div>
        {error && <p role="alert" className="text-sm text-rose-800">{t(error)}</p>}
      </section>
      {result && file && (
        <section aria-labelledby="import-preview" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 id="import-preview" className="text-lg font-bold">{t("Preview")}</h2>
          <p className="text-sm">{t("Jobs in the file")}: {jobs} · {t("Rows to correct")}: {wrong}</p>
          <div className="overflow-x-auto" role="region" aria-labelledby="import-preview" tabIndex={0}>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs font-bold uppercase text-slate-600"><tr>
                {["Row", "Job", "Location", "Salary", "Closing date", "Check"].map((name) => <th key={name} scope="col" className="px-3 py-2">{t(name)}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {result.rows.map((row) => (
                  <tr key={row.row} className="align-top">
                    <td className="px-3 py-2">{row.row}</td>
                    <th scope="row" className="px-3 py-2 font-semibold [overflow-wrap:anywhere]">{row.title ?? "—"}</th>
                    <td className="px-3 py-2">{row.location ?? "—"}</td>
                    <td className="px-3 py-2">{row.salaryMinimum ?? "—"} – {row.salaryMaximum ?? "—"}</td>
                    <td className="px-3 py-2">{row.applicationDeadline ?? "—"}</td>
                    <td className="px-3 py-2">
                      {row.errors.length > 0 && <ul className="list-disc pl-4 text-rose-800">{row.errors.map((field) => <li key={field}>{t(rules[field])}</li>)}</ul>}
                      {row.duplicate && <p className="text-amber-800">{t("You already have this job in this location")}</p>}
                      {row.errors.length === 0 && !row.duplicate && <span className="text-emerald-800">{t("Ready")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {wrong > 0
            ? <p className="text-sm font-semibold text-rose-800">{t("Correct these rows in your file, save it and choose it again.")}</p>
            : <button type="button" disabled={busy} onClick={() => void send(file, true)} className="min-h-11 rounded-md bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-60">{t("Save all as drafts")}</button>}
        </section>
      )}
    </>
  );
}
