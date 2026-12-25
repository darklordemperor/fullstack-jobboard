"use client";

import { useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { ActivityChart } from "@/features/admin/presentation/components/ActivityChart";
import {
  activityColumns, activityMetrics, activityValue, exportActivity, type ActivityReport, type ActivityRole,
} from "@/features/admin/presentation/activityReport";
import { apiClient } from "@/infrastructure/http/apiClient";
import { bangkokDay, saveCsv, validPeriod } from "@/components/ui/reportPeriod";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

const roles = [["jobseeker", "Jobseekers"], ["employer", "Employers"]] as const;

export function AdminActivity() {
  const t = useJobBoardText();
  const numbers = new Intl.NumberFormat(useJobSearchLanguage() === "th" ? "th-TH" : "en-US");
  const [dates, setDates] = useState(() => ({ from: bangkokDay(29), to: bangkokDay(0) }));
  const [report, setReport] = useState<ActivityReport>();
  const [problem, setProblem] = useState("");
  const [chosen, choose] = useState<Record<ActivityRole, string>>({ jobseeker: "applications", employer: "publishedJobs" });

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<{ data: ActivityReport }>("/api/v1/admin/activity", { params: dates, signal: abort.signal })
      .then((response) => { if (!abort.signal.aborted) setReport(response.data.data); })
      .catch(() => { if (!abort.signal.aborted) setProblem("Could not load analytics"); });
    return () => abort.abort();
  }, [dates]);

  const show = (value: number | null) => value === null ? "–" : numbers.format(value);

  return (
    <div className="space-y-6">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const next = { from: String(form.get("from")), to: String(form.get("to")) };
        setReport(undefined);
        setProblem(validPeriod(next) ? "" : "Choose up to 366 days.");
        if (validPeriod(next)) setDates(next);
      }}>
        {(["from", "to"] as const).map((key) => (
          <label key={key} className="grid gap-1 text-sm">
            {t(key === "from" ? "From" : "Until")} · {t("Bangkok time")}
            <input type="date" name={key} required defaultValue={dates[key]} className="rounded-lg border border-slate-300 bg-white p-2" />
          </label>
        ))}
        <button type="submit" className="rounded-lg bg-emerald-800 px-5 py-2 font-semibold text-white">{t("Apply dates")}</button>
        {report && (
          <button type="button" className="rounded-lg border border-slate-300 px-5 py-2 font-semibold"
            onClick={() => saveCsv(exportActivity(report), `activity-${report.from}-${report.to}.csv`)}>{t("CSV ↓")}</button>
        )}
      </form>
      {problem ? <p role="alert">{t(problem)}</p> : !report && <LoadingSkeleton label={t("Loading…")} shape="cards" />}
      {report && !problem && roles.map(([role, heading]) => {
        const metrics: Record<string, string> = activityMetrics[role];
        const metric = chosen[role];
        const label = `${t(heading)}: ${t(metrics[metric])}`;
        const columns = activityColumns(report, role, metric);
        return (
          <section key={role} aria-labelledby={`activity-${role}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 id={`activity-${role}`} className="text-lg font-bold">{t(heading)}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Object.entries(metrics).map(([key, name]) => (
                <button key={key} type="button" aria-pressed={metric === key} onClick={() => choose({ ...chosen, [role]: key })}
                  className={`rounded-xl border p-4 text-left ${metric === key ? "border-emerald-800 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                  <span className="text-sm font-semibold">{t(name)}{key === "active" && <> · {t("average per day")}</>}</span>
                  <strong className="block text-2xl">{show(activityValue(report.totals, role, key))}</strong>
                  <span className="text-xs text-slate-600">{t("Previous period")} · {show(activityValue(report.previous, role, key))}</span>
                </button>
              ))}
            </div>
            <h3 className="mt-6 font-semibold">
              {t(metrics[metric])} · {t(columns.length === report.days.length ? "per day" : metric === "active" ? "average per day, by week" : "per week")}
            </h3>
            <ActivityChart label={label} columns={columns} />
          </section>
        );
      })}
      <p className="text-sm text-slate-600">
        {t("Views and active accounts are counted only as totals. Jobseekers who turned off view history are left out.")}{" "}
        {report && (report.countedSince
          ? `${t("Counting started on")} ${report.countedSince}.`
          : t("Nothing has been counted yet."))}
      </p>
    </div>
  );
}
