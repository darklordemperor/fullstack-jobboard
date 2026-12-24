"use client";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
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
        <button type="submit" className="rounded-lg bg-emerald-800 px-5 py-2 font-semibold text-white">
          {t("Apply dates")}
        </button>
        {data && (
          <button
            type="button"
            className="rounded-lg border px-5 py-2 font-semibold"
            onClick={() => download(data, period, filters)}
          >
            {t("CSV ↓")}
          </button>
        )}
      </form>
      {problem ? <p role="alert">{t(problem)}</p> : !rows && <LoadingSkeleton label={t("Loading…")} shape="cards" />}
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
              <button type="button"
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
              <button type="button"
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
              <ListingLookup selected={data.listings[0]} change={listing=>drill({...filters,page:1,listing})}/>
              <button type="button" className="underline" onClick={()=>drill({})}>{t("Clear filters")}</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {dimensions.map(key=>filters[key] && <button type="button" key={key} className="rounded-full bg-emerald-50 px-3 py-2"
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
                      <button type="button" onClick={()=>drill({...filters,stage:s.name,page:1})} className="underline">{t(s.name[0].toUpperCase() + s.name.slice(1))} · {s.count}</button> · {t("Oldest (days)")}{" "}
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
                <button type="button"
                  className="py-2 font-bold aria-pressed:text-[light-dark(#046247,#6ee7b7)] aria-pressed:underline"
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
                    <th className="p-2"><button type="button" className="underline"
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
              <button type="button" disabled={rows.page<=1} onClick={()=>drill({...filters,page:rows.page-1})}>{t("Previous")}</button>
              {rows.page} / {rows.lastPage}
              <button type="button" disabled={rows.page>=rows.lastPage} onClick={()=>drill({...filters,page:rows.page+1})}>{t("Next")}</button>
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

function ListingLookup({selected,change}:{selected?: Report["listings"][number]; change:(id?:string)=>void}) {
  const t=useJobBoardText();
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [result,setResult]=useState<{items:Report["listings"];more:boolean}>();
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      apiClient.get("/api/v1/employer/workday/analytics/listings",{params:{search:query,page},signal:controller.signal})
        .then(({data})=>{if(!controller.signal.aborted)setResult(data.data)})
        .catch(()=>{if(!controller.signal.aborted)setError(true)});
    },300);
    return ()=>{controller.abort();clearTimeout(timer)};
  },[page,query,retry]);
  function go(value:number) {setPage(value);setResult(undefined);setError(false)}
  return <div className="flex max-w-full flex-wrap items-center gap-2">
    <input type="search" aria-label={t("Search listing titles")} placeholder={t("Search listing titles")} value={query} maxLength={120}
      className="max-w-full rounded border p-2" onChange={e=>{setQuery(e.target.value);go(1)}}/>
    <select aria-label={t("All listings")} className="max-w-full rounded border p-2" value={selected?.id??""}
      onChange={e=>change(e.target.value||undefined)}>
      <option value="">{t("All listings")}</option>
      {selected && <option value={selected.id}>{selected.title} #{selected.id}</option>}
      {result?.items.filter(job=>job.id!==selected?.id).map(job=><option key={job.id} value={job.id}>{job.title} #{job.id}</option>)}
    </select>
    {error?<button type="button" onClick={()=>{go(page);setRetry(v=>v+1)}}>{t("Retry")}</button>:!result?<span role="status">{t("Searching listings")}</span>:<>
      {!result.items.length && <span>{t("No matching listings")}</span>}
      {page>1 && <button type="button" className="underline" onClick={()=>go(page-1)}>{t("Previous listings")}</button>}
      {result.more && <button type="button" className="underline" onClick={()=>go(page+1)}>{t("More listings")}</button>}
    </>}
  </div>;
}
