"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { StageDurations } from "./StageDurations";
import { useEffect, useState, type FormEvent } from "react";
import { getJobHiringFunnel, getWorkspaceHiringFunnel } from "@/features/applications/composition/applicationDependencies";
import type { HiringReportDates, JobHiringFunnel, WorkspaceHiringFunnel } from "@/features/applications/domain/entities/JobHiringFunnel";

const stages = {
  applications: "Applications",
  reviewed: "Reviewed",
  shortlisted: "Shortlisted",
  interviews: "Interview scheduled",
  offers: "Offer sent",
  hires: "Hired",
  rejections: "Rejected",
  withdrawals: "Withdrawn",
} satisfies Record<keyof JobHiringFunnel["stages"], string>;

const conversions = {
  applicationToShortlist: "Application to shortlist",
  shortlistToInterview: "Shortlist to interview",
  interviewToOffer: "Interview to offer",
  offerToHire: "Offer to hire",
} satisfies Record<keyof JobHiringFunnel["conversion"], string>;

const dateField = "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-950 focus-visible:outline-2 focus-visible:outline-emerald-700";

function downloadHiringReport(report: JobHiringFunnel | WorkspaceHiringFunnel) {
  const id = "listing" in report ? report.listing.id : null;
  const rows = [
    ["Metric", "Value", "Unit"],
    ...(id === null ? [] : [["Listing ID", id, ""]]),
    ["From", report.from ?? "", "Asia/Bangkok"],
    ["To", report.to ?? "", "Asia/Bangkok"],
    ...Object.entries(stages).map(([key, label]) => [label, report.stages[key as keyof typeof stages], "applicants"]),
    ...Object.entries(conversions).map(([key, label]) => [label, report.conversion[key as keyof typeof conversions] ?? "", "percent"]),
    ["Average time to hire", report.averageDaysToHire ?? "", "days"],
    ...(report.sources ?? []).map(({ source, applications }) => [`Source: ${source}`, applications, "applicants"]),
    ...(report.campaignFunnel ?? []).flatMap(({ campaign, opened, started, submitted }) => [
      [`Campaign ${campaign} opened`, opened, "tab visits"], [`Campaign ${campaign} started`, started, "tab visits"],
      [`Campaign ${campaign} submitted`, submitted, "applications"],
    ]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = id === null ? "workspace-hiring-report.csv" : `job-${id}-hiring-report.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HiringReport({ listingId }: { listingId?: number }) {
  const t = useJobBoardText();
  const aggregate = listingId === undefined;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dates, setDates] = useState<HiringReportDates>({});
  const [report, setReport] = useState<JobHiringFunnel | WorkspaceHiringFunnel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState(false);

  useEffect(() => {
    let active = true;
    const dataRequest = listingId === undefined ? getWorkspaceHiringFunnel(dates) : getJobHiringFunnel.execute(listingId, dates);
    dataRequest.then((data) => {
      if (active) setReport(data);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "The hiring report could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [dates, listingId]);

  function load(next: HiringReportDates) {
    setLoading(true);
    setError(null);
    setDateError(false);
    setDates(next);
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from && to && from > to) {
      setDateError(true);
      return;
    }
    load({ from: from || undefined, to: to || undefined });
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href={aggregate ? "/employer/jobs" : `/employer/jobs/${listingId}/applicants`} className="text-sm font-bold text-emerald-800 hover:underline">
          {aggregate ? t("← Back to job listings") : t("← Back to applicants")}
        </Link>
        <header>
          <h1 className="text-3xl font-bold">{aggregate ? t("Workspace hiring report") : t("Hiring report")}</h1>
          {report && "listing" in report ? <p className="mt-2 text-lg font-semibold text-slate-700 [overflow-wrap:anywhere]">{report.listing.title}</p> : null}
        </header>
        <form onSubmit={filter} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">{t("Filter by application submission date in Thailand. Stage counts reflect progress to date.")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-bold">
              {t("From")}
              <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setDateError(false); }} className={dateField} />
            </label>
            <label className="text-sm font-bold">
              {t("To")}
              <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setDateError(false); }} className={dateField} />
            </label>
          </div>
          {dateError ? <p role="alert" className="text-sm text-rose-800">{t("The end date must be on or after the start date.")}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={loading} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{t("Apply dates")}</button>
            <button type="button" disabled={loading} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold text-emerald-800 disabled:opacity-60" onClick={() => {
              setFrom("");
              setTo("");
              load({});
            }}>{t("All dates")}</button>
            {report && !loading && !error && (
              <button type="button" onClick={() => downloadHiringReport(report)} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold text-emerald-800">{t("Download CSV")}</button>
            )}
          </div>
        </form>
        {!loading && report && !error && <StageDurations key={[listingId, dates.from, dates.to].join("/")} query={new URLSearchParams({...(listingId ? {listing:String(listingId)} : {}), ...(dates.from ? {from:dates.from}:{}), ...(dates.to ? {to:dates.to}:{})}).toString()} />}
        {loading ? <LoadingSkeleton label={t("Loading hiring report…")} shape="cards" /> : null}
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <p role="alert" className="text-rose-900">{error}</p>
            <button type="button" onClick={() => load({ ...dates })} className="mt-2 font-bold underline">{t("Try again")}</button>
          </div>
        ) : null}
        {!loading && !error && report ? (
          <div className="grid items-start gap-5 md:grid-cols-2">
            <section aria-labelledby="stage-counts" className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 id="stage-counts" className="text-lg font-bold">{t("Applicants by stage")}</h2>
              {report.stages.applications === 0 ? <p className="mt-2 text-sm text-slate-600">{t("No applications in this date range.")}</p> : null}
              <table className="mt-3 w-full text-sm">
                <thead><tr className="text-left text-slate-600"><th scope="col" className="py-2">{t("Stage")}</th><th scope="col" className="py-2 text-right">{t("Applicants")}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(stages).map(([key, label]) => (
                    <tr key={key}><th scope="row" className="py-2 text-left font-medium">{t(label)}</th><td className="py-2 text-right font-bold tabular-nums">{report.stages[key as keyof typeof stages]}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section aria-labelledby="progression" className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 id="progression" className="text-lg font-bold">{t("Stage conversion")}</h2>
              <dl className="mt-3 divide-y divide-slate-100 text-sm">
                {Object.entries(conversions).map(([key, label]) => {
                  const rate = report.conversion[key as keyof typeof conversions];
                  return (
                    <div key={key} className="flex justify-between gap-3 py-2">
                      <dt>{t(label)}</dt><dd className="font-bold tabular-nums">{rate === null ? "—" : `${rate}%`}</dd>
                    </div>
                  );
                })}
                <div className="flex justify-between gap-3 py-2">
                  <dt>{t("Average time to hire")}</dt><dd className="font-bold tabular-nums">{report.averageDaysToHire === null ? "—" : `${report.averageDaysToHire} days`}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-600">{t("Time to hire runs from application submission to hire.")}</p>
            </section>
            {Boolean(report.sources?.length) && (
              <section aria-labelledby="application-sources" className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 md:col-span-2">
                <h2 id="application-sources" className="text-lg font-bold">{t("Application sources")}</h2>
                <dl className="mt-3 divide-y divide-slate-100 text-sm">
                  {report.sources?.map(({ source, applications }) => (
                    <div key={source} className="flex justify-between gap-3 py-2">
                      <dt className="min-w-0 [overflow-wrap:anywhere]">
                        {source === "search" ? t("JobBoard search") : source === "untracked" ? t("Untracked") : source.replace(/^campaign:/, "")}
                      </dt>
                      <dd className="font-bold tabular-nums">{applications}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {Boolean(report.campaignFunnel?.length) && (
              <section aria-labelledby="campaign-funnel" className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 md:col-span-2">
                <h2 id="campaign-funnel" className="text-lg font-bold">{t("Campaign activity")}</h2>
                <p className="text-sm text-slate-600">{t("Views and application starts count once per browser tab, job and campaign. Submissions count saved applications.")}</p>
                <div className="overflow-x-auto">
                  <table className="mt-3 w-full text-sm">
                    <thead><tr><th scope="col" className="text-left">{t("Campaign")}</th><th scope="col">{t("Opened")}</th><th scope="col">{t("Started")}</th><th scope="col">{t("Submitted")}</th></tr></thead>
                    <tbody>{report.campaignFunnel?.map((row) => (
                      <tr key={row.campaign} className="text-center"><th scope="row" className="py-2 text-left [overflow-wrap:anywhere]">{row.campaign}</th><td>{row.opened}</td><td>{row.started}</td><td>{row.submitted}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
