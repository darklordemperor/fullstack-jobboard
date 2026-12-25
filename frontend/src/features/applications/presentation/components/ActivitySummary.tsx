"use client";

import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

type Summary = operations["getActivitySummary"]["responses"][200]["content"]["application/json"]["data"];
const periods = [[30, "Last 30 days"], [90, "Last 90 days"], [365, "Last 365 days"]] as const;

export function ActivitySummary() {
  const t = useJobBoardText();
  const numbers = new Intl.NumberFormat(useJobSearchLanguage() === "th" ? "th-TH" : "en-US");
  const [days, setDays] = useState(90);
  const [summary, setSummary] = useState<Summary>();
  const [failed, fail] = useState(false);

  async function load(period: number) {
    setDays(period);
    fail(false);
    try {
      const response = await apiClient.get<{ data: Summary }>("/api/v1/jobseeker/activity-summary", { params: { days: period } });
      setSummary(response.data.data);
    } catch {
      fail(true);
    }
  }

  // An answer for another period stays hidden while the chosen one loads.
  const current = !failed && summary?.days === days ? summary : undefined;
  const figures = current && [
    ["Applications sent", numbers.format(current.applications)],
    ["Employers who replied", current.applications === 0 ? "0" : `${numbers.format(current.replied)} (${Math.round((100 * current.replied) / current.applications)}%)`],
    ["Average days until a reply", current.daysToReply === null ? "–" : numbers.format(current.daysToReply)],
    ["Interviews", numbers.format(current.interviews)],
    ["Offers", numbers.format(current.offers)],
    ["Hired", numbers.format(current.hires)],
    ["Saved jobs", numbers.format(current.savedJobs)],
  ];

  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm" onToggle={(event) => {
      if (event.currentTarget.open && !summary) void load(days);
    }}>
      <summary className="cursor-pointer font-bold">{t("My activity")}</summary>
      <label className="my-3 flex items-center gap-2">
        {t("Period")}
        <select value={days} onChange={(event) => void load(Number(event.target.value))} className="rounded border border-slate-300 bg-white p-2">
          {periods.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </label>
      {failed && <p role="alert">{t("Could not load analytics")} <button type="button" className="underline" onClick={() => void load(days)}>{t("Retry")}</button></p>}
      {!failed && !current && <p role="status">{t("Loading…")}</p>}
      {figures && (
        <>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {figures.map(([label, value]) => <div key={label}><dt className="text-slate-600">{t(label)}</dt><dd className="text-lg font-bold">{value}</dd></div>)}
          </dl>
          <p className="mt-3 text-slate-600">{t("Counts what happened to applications you sent in this period. Only you can see this.")}</p>
        </>
      )}
    </details>
  );
}
