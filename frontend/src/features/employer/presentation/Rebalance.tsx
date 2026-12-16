"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Plan = operations["rebalanceWorkday"]["responses"][200]["content"]["application/json"]["data"];

export function Rebalance({ refresh }: {refresh:()=>void}) {
  const t = useJobBoardText();
  const [plan, setPlan] = useState<Plan>();
  const [excluded, setExcluded] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  type Forecast = operations["recruiterForecast"]["responses"][200]["content"]["application/json"]["data"]["items"];
  const [forecast,setForecast]=useState<Forecast>();
  const [date,setDate]=useState<string>();
  type Scheduled = operations["scheduledReassignments"]["responses"][200]["content"]["application/json"]["data"]["items"];
  const [history,setHistory]=useState<Scheduled>();
  const [today] = useState(()=>Date.now());
  const [retryDates,setDates]=useState<Record<number,string>>({});
  const endpoint="/api/v1/employer/workday/reassignments";
  async function review(action:"list"|"schedule"|"cancel",id?:number) {
    setBusy(true);
    setFailed(false);
    try {
      if (action==="schedule" && plan && date) {
        await apiClient.post(endpoint,{date,excluded,token:plan.token});
        setPlan(undefined);
        setDate(undefined);
      }
      if (action==="cancel") await apiClient.delete(endpoint+"/"+id);
      setHistory((await apiClient.get(endpoint)).data.data.items);
    } catch {
      setFailed(true);
    } finally { setBusy(false); }
  }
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
        {row.date} · {row.name} ({row.timezone}) · {t("Active applications")} {row.active} / {row.capacity??"∞"} · {t("Interviews")} {row.interviewMinutes} {t("min")} {row.off && t("Day off")}
        {row.risk && <button className="ml-2 font-semibold underline" onClick={()=>void request([],undefined,row.date)}>{t("Capacity risk · preview moves")}</button>}
      </div>)}
    </div>}
    {date && <p>{t("Planning for")} {date} · {t("Apply moves takes effect now. Scheduled moves run at 09:00 Bangkok.")}</p>}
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
    {plan && plan.moves.length>0 && date && date>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok"}).format(new Date()) &&
      <button className="mr-3 rounded border p-2" onClick={()=>{
        if(window.confirm(t("Schedule moves")+" · "+date+" 09:00 Bangkok ("+plan.moves.length+")")) void review("schedule");
      }}>{t("Schedule moves")} · {date}</button>}
    {plan && (plan.moves.length ? <button className="rounded bg-emerald-800 p-2 text-white" onClick={()=>{
      if(window.confirm([t("Apply moves")+" ("+plan.moves.length+")",...plan.moves.map(m=>"#"+m.id+" "+m.from+" → "+m.to)].join("\n"))) void request(excluded,plan.token);
    }}>{t("Apply moves")}</button> : <p>{t("No eligible moves")}</p>)}
    <div>
      <button className="underline" onClick={()=>void review("list")}>{t("Review scheduled moves")}</button>
      {history?.length===0 && <p>{t("No scheduled moves")}</p>}
      {history?.map(item=><article className="mt-2 border-t py-2" key={item.id}>
        <strong>#{item.id} · {item.date} {t("09:00 Bangkok ·")} {t(item.status)}</strong>
        {item.moves.map(move=><p key={move.id}>#{move.id} {move.title} · {move.from} → {move.to}</p>)}
        {item.conflicts?.map(conflict=><p className="text-amber-900" key={conflict.id}>#{conflict.id} · {t(conflict.reason)}</p>)}
        {["skipped","failed","expired"].includes(item.status)&&<form className="flex flex-wrap gap-3" onSubmit={e=>{
          e.preventDefault();setPlan(undefined);void request(item.excluded??[],undefined,retryDates[item.id]);
        }}>
          <label>{t("New date (Bangkok)")} <input required type="date" value={retryDates[item.id]??""}
            min={new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok"}).format(today+86400000)}
            max={new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok"}).format(today+30*86400000)}
            onChange={e=>setDates({...retryDates,[item.id]:e.target.value})}/></label>
          <button type="submit" className="underline">{t("Preview a new plan")}</button>
          <span>{t("Recalculates the whole workspace with the original exclusions. Review all moves before scheduling.")}</span>
        </form>}
        {item.status==="pending" && <button className="underline" onClick={()=>void review("cancel",item.id)}>{t("Cancel plan")} #{item.id}</button>}
      </article>)}
    </div>
  </fieldset>;
}
