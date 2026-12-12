"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { apiClient } from "@/infrastructure/http/apiClient";
import {
  keys,
  metrics,
  dimensions, removeFilter, type Filters, exportReport,
  type Metric,
  type Report,
} from "@/features/employer/presentation/recruitmentReport";
const day = (ago: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(
    new Date(Date.now() - ago * 86400000),
  );
const periods = ["current", "previous"] as const;
function download(data: Report, period: "current" | "previous", filters: Filters) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([exportReport(data, period, filters)], { type: "text/csv;charset=utf-8" }));
  anchor.download = "recruitment-" + data[period].from + "-" + data[period].to + ".csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}
function Dashboard() {
  const t = useJobBoardText();
  const [dates, setDates] = useState(() => ({ from: day(29), to: day(0) }));
  const [data, setData] = useState<Report>();
  const [problem, setProblem] = useState("");
  const [metric, select] = useState<Metric>("applications");
  const [period, compare] = useState<"current" | "previous">("current");
  const [group, split] = useState<"sources" | "recruiters">("sources");
  const [filters, setFilters] = useState<Filters>({});
  function drill(next: Filters) {
    setProblem("");
    setData(undefined);
    setFilters(next);
  }
  useEffect(() => {
    const abort = new AbortController();
    apiClient
      .get<{ data: Report }>("/api/v1/employer/workday/analytics", { params: {...dates,...filters}, signal: abort.signal })
      .then((response) => {
        if (!abort.signal.aborted) setData(response.data.data);
      })
      .catch(() => {
        if (!abort.signal.aborted) setProblem("Could not load analytics");
      });
    return () => abort.abort();
  }, [dates, filters]);
  const rows = data?.[period];
  const max = Math.max(1, data?.current[metric] ?? 0, data?.previous[metric] ?? 0);
  const value = (v: number | null, k: Metric) =>
    v == null ? "—" : String(v) + (k.endsWith("Rate") ? "%" : "");
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-5 text-slate-900">
      <Link href="/employer/jobs" className="text-sm font-semibold text-emerald-800 underline">
        {t("Back to job listings")}
      </Link>
      <h1 className="text-3xl font-bold">{t("Recruitment analytics")}</h1>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const from = String(form.get("from")),
            to = String(form.get("to"));
          setData(undefined);
          if (from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000) {
            setProblem("Choose up to 366 days.");
            return;
          }
          setProblem("");
          setFilters({...filters,page:1});
          setDates({ from, to });
        }}
      >
        {(["from", "to"] as const).map((key) => (
          <label className="grid gap-1 text-sm" key={key}>
            {t(key === "from" ? "From" : "Until")} · {t("Bangkok time")}
            <input
              className="rounded-lg border bg-white p-2"
              required
              name={key}
              type="date"
              defaultValue={dates[key]}
            />
          </label>
        ))}
        <button className="rounded-lg bg-emerald-800 px-5 py-2 font-semibold text-white">
          {t("Apply dates")}
        </button>
        {data && (
          <button
            type="button"
            className="rounded-lg border px-5 py-2 font-semibold"
            onClick={() => download(data, period, filters)}
          >
            CSV ↓
          </button>
        )}
      </form>
      {problem ? <p role="alert">{t(problem)}</p> : !rows && <p role="status">{t("Loading…")}</p>}
      {data && rows && (
        <>
          <p className="text-sm">
            {t("Applications received in each period, with outcomes as of today.")}{" "}
            {t(
              "Completed interviews followed by offers. Acceptance counts applications with an accepted offer.",
            )}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {keys.map((k) => (
              <button
                key={k}
                aria-pressed={metric === k}
                onClick={() => select(k)}
                className={
                  "rounded-xl border p-4 text-left " +
                  (metric === k ? "border-emerald-800 bg-emerald-50" : "bg-white")
                }
              >
                <span className="text-sm font-semibold">{t(metrics[k])}</span>
                <strong className="block text-2xl">{value(data.current[k], k)}</strong>
                <span className="text-xs text-slate-600">
                  {t("Previous period")} · {value(data.previous[k], k)}
                </span>
              </button>
            ))}
          </div>
          <section className="space-y-3 rounded-xl border bg-white p-5">
            <h2 className="text-lg font-bold">{t(metrics[metric])}</h2>
            {periods.map((p) => (
              <div key={p}>
                <p>
                  {t(p === "current" ? "Current period" : "Previous period")} · {data[p].from} — {data[p].to}{" "}
                  · <strong>{value(data[p][metric], metric)}</strong>
                </p>
                <div className="mt-1 h-4 rounded bg-slate-100">
                  <div
                    className={"h-full rounded " + (p === "current" ? "bg-emerald-700" : "bg-slate-500")}
                    style={{ width: (100 * (data[p][metric] ?? 0)) / max + "%" }}
                  />
                </div>
              </div>
            ))}
          </section>
          <div className="flex flex-wrap gap-4">
            {periods.map((p) => (
              <button
                key={p}
                aria-pressed={period === p}
                className="rounded border px-4 py-2 aria-pressed:bg-emerald-800 aria-pressed:text-white"
                onClick={() => {compare(p); if ((filters.page ?? 1)>1) drill({...filters,page:1});}}
              >
                {t(p === "current" ? "Current period" : "Previous period")}
              </button>
            ))}
          </div>
          <section className="space-y-4 rounded-xl border bg-white p-4">
            <div className="flex flex-wrap gap-3">
              <select aria-label={t("All listings")} className="max-w-full rounded border p-2" value={filters.listing ?? ""}
                onChange={e=>drill({...filters,page:1,listing:e.target.value || undefined})}>
                <option value="">{t("All listings")}</option>
                {data.listings.map(job=><option key={job.id} value={job.id}>{job.title} #{job.id}</option>)}
              </select>
              <button className="underline" onClick={()=>drill({})}>{t("Clear filters")}</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {dimensions.map(key=>filters[key] && <button key={key} className="rounded-full bg-emerald-50 px-3 py-2"
                onClick={()=>drill(removeFilter(filters,key))}>
                {t("Remove filter")} · {t(key[0].toUpperCase()+key.slice(1))} · {filters[key]} ×
              </button>)}
            </div>
            <h2 className="text-lg font-bold">{t("Stage backlog")}</h2>
            {rows.stages.length === 0
              ? t("No activity")
              : rows.stages.map((s) => (
                  <div key={s.name}>
                    <p>
                      <button onClick={()=>drill({...filters,stage:s.name,page:1})} className="underline">{t(s.name[0].toUpperCase() + s.name.slice(1))} · {s.count}</button> · {t("Oldest (days)")}{" "}
                      {s.oldestDays}
                    </p>
                    <div
                      className="mt-1 h-2 rounded bg-amber-500"
                      style={{ width: (100 * s.count) / Math.max(1, rows.applications) + "%" }}
                    />
                  </div>
                ))}
          </section>
          <section className="overflow-auto rounded-xl border bg-white p-4">
            <div className="flex gap-4">
              {(["sources", "recruiters"] as const).map((g) => (
                <button
                  className="py-2 font-bold aria-pressed:text-emerald-800 aria-pressed:underline"
                  key={g}
                  aria-pressed={g === group}
                  onClick={() => split(g)}
                >
                  {t(g === "sources" ? "By source" : "By recruiter")}
                </button>
              ))}
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {[
                    group === "sources" ? "Source" : "Recruiter",
                    "Applications",
                    "Active applications",
                    "Hires",
                    "Applications to hires",
                  ].map((label) => (
                    <th className="p-2" key={label}>
                      {t(label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows[group].map((r) => (
                  <tr key={r.name} className="border-t">
                    <th className="p-2"><button className="underline"
                      onClick={()=>drill({...filters,[group==="sources"?"source":"recruiter"]:r.name,page:1})}>{r.name}</button></th>
                    <td>{r.applications}</td>
                    <td>{r.active}</td>
                    <td>{r.hires}</td>
                    <td>{((100 * r.hires) / r.applications).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows[group].length && <p>{t("No activity")}</p>}
          </section>
          <section className="space-y-3 rounded-xl border bg-white p-4">
            <h2 className="font-bold">{t("Applications")} · {rows.applications}</h2>
            {rows.items.map(item=><p key={item.id}>
              <Link className="underline" href={"/employer/applications/"+item.id}>#{item.id} {item.title}</Link>
              {" · "}{t(item.stage)} · {item.source} · {item.recruiter}
            </p>)}
            <div className="flex gap-3">
              <button disabled={rows.page<=1} onClick={()=>drill({...filters,page:rows.page-1})}>{t("Previous")}</button>
              {rows.page} / {rows.lastPage}
              <button disabled={rows.page>=rows.lastPage} onClick={()=>drill({...filters,page:rows.page+1})}>{t("Next")}</button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
export default function AnalyticsPage() {
  const workspace = useRecruitingWorkspace();
  return <Dashboard key={workspace?.ownerId ?? "own"} />;
}
