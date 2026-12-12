"use client";

import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { RecruiterAvailabilityEditor } from "@/features/interviews/presentation/components/RecruiterAvailabilityEditor";

type Envelope = operations["getRecruiterWorkday"]["responses"][200]["content"]["application/json"];
const stages = { submitted: "Submitted", reviewing: "Reviewing", shortlisted: "Shortlisted" } as const;
const sections = [
  ["unassigned", "Unassigned applications", ""],
  ["assigned", "Assigned to me", ""],
  ["waitingForReply", "Messages waiting for a reply", "#application-messages"],
  ["interviews", "Today’s interviews", ""],
  ["pendingOffers", "Offers awaiting approval", ""],
] as const;

export default function RecruiterWorkdayPage() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const dateFormat = new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Bangkok" });
  const [data, setData] = useState<Envelope["data"] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState<"saved" | "error" | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [overduePage, setOverduePage] = useState(1);

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<Envelope>("/api/v1/employer/workday", { signal: abort.signal, params: { ...filters, overduePage } }).then(({ data }) => {
      if (!abort.signal.aborted) {
        setData(data.data);
        setError(false);
      }
    }).catch(() => {
      if (!abort.signal.aborted) setError(true);
    });
    return () => abort.abort();
  }, [reload, filters, overduePage]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = Array.from(new FormData(event.currentTarget), ([key, value]) => [key, String(value)]);
    setFilters(Object.fromEntries(entries.filter(([, value]) => value !== "")));
    setOverduePage(1);
  }

  async function saveAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setAssignmentStatus(null);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put("/api/v1/employer/workday/assignment", { ...(data?.workloads?.length?{capacities:Object.fromEntries(data.workloads.map(row=>{const value=fields.get("capacity-"+row.id);return [row.id,value?Number(value):null]}))}:{}), hours: Number(fields.get("hours")), enabled: fields.has("enabled"), automatic: fields.has("automatic") });
      setReload(value => value + 1);
      setAssignmentStatus("saved");
    } catch { setAssignmentStatus("error"); } finally { setSaving(false); }
  }

  async function saveLimits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const limits = Object.fromEntries(Object.keys(stages).map((stage) => [stage, Number(fields.get(stage))]));
    setSaving(true);
    setSaveError(false);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put("/api/v1/employer/workday/stage-limits", limits);
      setReload((value) => value + 1);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <Link href="/employer/jobs" className="text-sm font-semibold text-emerald-800 underline">{t("Back to job listings")}</Link>
      <h1 className="text-2xl font-bold">{t("Recruiter workday")}</h1>
      {error && <p role="alert">{t("The recruiting workday could not be loaded.")}</p>}
      {!data && !error && <p role="status">{t("Loading today’s work…")}</p>}
      {data && <>
        <p className="text-sm text-slate-600"><time dateTime={data.date}>{new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { dateStyle: "long", timeZone: "Asia/Bangkok" }).format(new Date(data.date))}</time> · {t("Bangkok time")}</p>
        {data.canConfigureStageLimits && <Rebalance key={reload} refresh={()=>setReload(v=>v+1)} />}
        {data.canConfigureStageLimits && <form onSubmit={saveAssignment} className="grid gap-3 rounded-lg border bg-white p-4 text-sm">
          <h2 className="font-bold">{t("Assignment rules")}</h2>
          <label><input type="checkbox" name="enabled" defaultChecked={data.assignment?.enabled} /> {t("Alert me about unassigned applications")}</label>
          <label>{t("Hours before alert")} <input name="hours" type="number" className="w-24 rounded border p-2" required min={1} max={720} defaultValue={data.assignment?.hours ?? 24} /></label>
          <label><input type="checkbox" name="automatic" defaultChecked={data.assignment?.automatic} /> {t("When alerts are enabled, rotate available recruiters after twice this interval")}</label>
          {data.workloads?.map(row=><label key={row.id} className="flex flex-wrap items-center justify-between gap-3">{row.name} · {row.active} {t("Active applications")}
          <span>{t("Capacity")} <input className="w-24 rounded border px-2 py-1" name={"capacity-"+row.id} type="number" min="0" max="10000" placeholder="∞" defaultValue={row.capacity??""}/></span></label>)}
          {data.workloads?.length?<p>{t("Blank means unlimited. Zero pauses automatic assignment.")}</p>:null}
          {!!data.decisions?.length&&<details><summary>{t("Assignment decisions")}</summary>{data.decisions.map(d=><p key={d.application_id}>#{d.application_id} · {d.code==="least_loaded" ? [d.recruiterName??t("Former recruiter"),t("Fewest active applications"),d.active_count].join(" · ") : t(d.code==="capacity"?"At capacity":d.code==="unavailable"?"No available recruiter":d.reason)} · {d.decided_at} UTC</p>)}</details>}
          <button disabled={saving} className="justify-self-start rounded bg-emerald-800 px-3 py-2 text-white">{t("Save assignment rules")}</button>
          {assignmentStatus && <p role={assignmentStatus === "error" ? "alert" : "status"}>{t(assignmentStatus === "error" ? "Could not save assignment rules." : "Assignment rules saved.")}</p>}
        </form>}
        <div className="grid gap-4 md:grid-cols-2">
          {sections.map(([key, title, fragment]) => (
            <section key={key} aria-labelledby={`workday-${key}`} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
              <h2 id={`workday-${key}`} className="font-bold">{t(title)}</h2>
              {!data[key]?.length && <p className="mt-2 text-sm text-slate-600">{t("No items.")}</p>}
              <ul className="mt-2 divide-y divide-slate-100">
                {data[key]?.map((item, index) => (
                  <li key={`${item.applicationId}-${index}`} className="py-2 text-sm [overflow-wrap:anywhere]">
                    <Link href={`/employer/applications/${item.applicationId}${fragment}`} className="font-semibold text-emerald-800 underline">{item.applicant} · {item.jobTitle}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <RecruiterAvailabilityEditor />
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4" aria-labelledby="overdue-applications">
          <h2 id="overdue-applications" className="font-bold">{t("Overdue applications")}</h2>
          {data.canConfigureStageLimits && <form onSubmit={(event) => void saveLimits(event)} className="flex flex-wrap items-end gap-3">
            {(Object.keys(stages) as (keyof typeof stages)[]).map((stage) => <label key={stage} className="grid gap-1 text-sm">{t(stages[stage])} ({t("Days")})
              <input type="number" required min={1} max={365} name={stage} defaultValue={data.stageLimits?.[stage] ?? ""} className="w-24 rounded-md border border-slate-300 p-2" />
            </label>)}
            <button disabled={saving} className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-bold text-white">{t("Save stage limits")}</button>
          </form>}
          {saveError && <p role="alert" className="text-rose-800">{t("Stage limits could not be saved.")}</p>}
          {data.stageLimits && data.overdueFilters && <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">{t("Job listing")}<select name="listing" className="rounded-md border p-2">
              <option value="">{t("All")}</option>
              {data.overdueFilters.listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.name}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm">{t("Application stage")}<select name="stage" className="rounded-md border p-2">
              <option value="">{t("All")}</option>
              {Object.entries(stages).map(([stage, label]) => <option key={stage} value={stage}>{t(label)}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm">{t("Recruiter")}<select name="recruiter" className="rounded-md border p-2">
              <option value="">{t("All")}</option><option value="0">{t("Unassigned")}</option>
              {data.overdueFilters.recruiters.map((recruiter) => <option key={recruiter.id} value={recruiter.id}>{recruiter.name}</option>)}
            </select></label>
            <button className="rounded-md border px-3 py-2 text-sm font-semibold">{t("Apply filters")}</button>
          </form>}
          {data.overduePagination && <p role="status" className="text-sm text-slate-700">{t("Total overdue applications")} {data.overduePagination.total}</p>}
          {data.stageLimits && !data.overdue?.length && <p className="text-sm text-slate-600">{t("No overdue applications.")}</p>}
          <ul className="divide-y divide-slate-100">{data.overdue?.map((item) => <li key={item.applicationId} className="py-2 text-sm">
            <Link href={`/employer/applications/${item.applicationId}`} className="font-semibold text-emerald-800 underline">{item.applicant} · {item.jobTitle}</Link> · {t(stages[item.stage])} · {item.recruiter ?? t("Unassigned")}
            {item.enteredStageAt && item.dueAt && <p className="mt-1 text-slate-700">
              {t("Entered stage")} <time dateTime={item.enteredStageAt}>{dateFormat.format(new Date(item.enteredStageAt))}</time>
              {" · "}{t("Due date")} <time dateTime={item.dueAt}>{dateFormat.format(new Date(item.dueAt))}</time>
              {" · "}{t("Days overdue")} {item.overdueDays}
            </p>}
          </li>)}</ul>
          {data.overduePagination && data.overduePagination.lastPage > 1 && <nav aria-label={t("Overdue application pages")} className="flex items-center gap-3">
            <button type="button" disabled={overduePage <= 1} onClick={() => setOverduePage((page) => page - 1)} className="rounded-md border px-3 py-2 disabled:opacity-50">{t("Previous")}</button>
            <span>{data.overduePagination.currentPage} / {data.overduePagination.lastPage}</span>
            <button type="button" disabled={overduePage >= data.overduePagination.lastPage} onClick={() => setOverduePage((page) => page + 1)} className="rounded-md border px-3 py-2 disabled:opacity-50">{t("Next")}</button>
          </nav>}
        </section>
      </>}
    </main>
  );
}

type Plan = operations["rebalanceWorkday"]["responses"][200]["content"]["application/json"]["data"];

function Rebalance({ refresh }: {refresh:()=>void}) {
  const t = useJobBoardText();
  const [plan, setPlan] = useState<Plan>();
  const [excluded, setExcluded] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  type Forecast = operations["recruiterForecast"]["responses"][200]["content"]["application/json"]["data"]["items"];
  const [forecast,setForecast]=useState<Forecast>();
  const [date,setDate]=useState<string>();
  async function predict(days:number) {
    setBusy(true);setFailed(false);setPlan(undefined);setExcluded([]);setDate(undefined);setForecast(undefined);
    try {
      const response=await apiClient.get("/api/v1/employer/workday/forecast",{params:{days}});
      setForecast(response.data.data.items);
    } catch { setFailed(true); } finally { setBusy(false); }
  }
  async function request(ids: number[], token?: string, targetDate=date) {
    setDate(targetDate || undefined);
    setBusy(true);
    setFailed(false);
    setExcluded(ids);
    try {
      const response = await apiClient.post("/api/v1/employer/workday/rebalance", {excluded:ids, token, date:targetDate||undefined});
      if (token) refresh();
      else setPlan(response.data.data);
    } catch {
      setFailed(true);
      setPlan(undefined);
    } finally { setBusy(false); }
  }

  return <fieldset disabled={busy} className="space-y-3 rounded-lg border bg-white p-4 text-sm">
    <h2 className="font-semibold">{t("Capacity forecast")}</h2>
    <p>{t("Current assignments held constant. Interview minutes reduce daily capacity. Days off have zero capacity.")}</p>
    {[7,14,30].map(days=><button className="mr-2 rounded border p-2" key={days} onClick={()=>void predict(days)}>{days} {t("Days")}</button>)}
    {forecast && <div className="max-h-80 overflow-auto">
      {forecast.map(row=><div className={row.risk?"border-l-4 border-amber-600 bg-amber-50 p-2":"border-b p-2"} key={row.member+"-"+row.date}>
        {row.date} · {row.name} ({row.timezone}) · {t("Active applications")} {row.active} / {row.capacity??"∞"} · {t("Interviews")} {row.interviewMinutes} min {row.off && t("Day off")}
        {row.risk && <button className="ml-2 font-semibold underline" onClick={()=>void request([],undefined,row.date)}>{t("Capacity risk · preview moves")}</button>}
      </div>)}
    </div>}
    {date && <p>{t("Planning for")} {date} · {t("Approved moves take effect immediately.")}</p>}
    <button className="font-bold underline" onClick={()=>void request([],undefined,"")}>{t("Preview workload redistribution")}</button>
    {failed && <p role="alert">{t("Refresh the workload preview and try again.")}</p>}
    {excluded.length>0 && <p>{t("Excluded applications")} {excluded.map(id=><button key={id} className="px-2 underline" onClick={()=>void request(excluded.filter(other=>other!==id))}>{t("Restore application")} #{id}</button>)}</p>}
    {plan && <p>{t("Active applications")} · {t("Before and after")}</p>}
    {plan?.totals.map(row=><p key={row.id}>{row.name} #{row.id} · {row.before} → {row.after}</p>)}
    {plan?.blocked.map(row=><p key={row.id}>#{row.id} {row.title} · {t(row.reason)}</p>)}
    {plan?.moves.map(move=><p key={move.id}>
      #{move.id} {move.title} · {move.from} → {move.to} · {t(move.reason)}
      <button className="ml-3 underline" onClick={()=>void request([...excluded,move.id])}>{t("Exclude and recalculate")}</button>
    </p>)}
    {plan && (plan.moves.length ? <button className="rounded bg-emerald-800 p-2 text-white" onClick={()=>{
      if(window.confirm([t("Apply moves")+" ("+plan.moves.length+")",...plan.moves.map(m=>"#"+m.id+" "+m.from+" → "+m.to)].join("\n"))) void request(excluded,plan.token);
    }}>{t("Apply moves")}</button> : <p>{t("No eligible moves")}</p>)}
  </fieldset>;
}
