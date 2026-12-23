"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import Link from "next/link";
import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { formatSalary } from "../jobListingPresentation";

type Recommendation = components["schemas"]["Recommendation"];
const path = "/api/v1/jobseeker/recommendations";
const reasons = { skills: "Skills or keywords", category: "Category", salary: "Salary", location: "Location", employment: "Employment type", mode: "Work mode" };

export function Recommendations({ saved, pending, toggle }: {
  saved: number[]; pending: number[]; toggle: (id: number) => void;
}) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [items, setItems] = useState<Recommendation[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const [hidden,setHidden]=useState<{id:number;title:string}[]>();
  const [undo,setUndo]=useState<number>();
  const historyPath="/api/v1/jobseeker/dismissed";
  async function history(){
    setError(false);setBusy(true);
    try{setHidden((await apiClient.get(historyPath)).data.data.items)}
    catch{setError(true)}finally{setBusy(false)}
  }
  async function load(dismiss?: number,restore?:number) {
    setBusy(true);
    setError(false);
    try {
      if(restore!==undefined){
        await apiClient.get("/sanctum/csrf-cookie");
        await apiClient.delete(historyPath+"/"+restore);
        setHidden(prev=>prev?.filter(x=>x.id!==restore));
        if(undo===restore)setUndo(undefined);
      }
      if (dismiss !== undefined) {
        await apiClient.get("/sanctum/csrf-cookie");
        await apiClient.delete(path + "/" + dismiss);
        setUndo(dismiss);setHidden(undefined);
        setItems(previous => previous?.filter(job => job.id !== dismiss));
      }
      const result = await apiClient.get<{ data: { items: Recommendation[] } }>(path);
      setItems(result.data.data.items);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <details className="rounded-lg border border-emerald-200 bg-white p-4"
    onToggle={event => { if (event.currentTarget.open && !busy) void load(); }}>
    <summary className="cursor-pointer font-bold text-emerald-900">{t("Recommended for you")}</summary>
    <div className="my-2 flex flex-wrap gap-4">
      {undo && <button disabled={busy} className="font-semibold text-emerald-800 underline" onClick={()=>void load(undefined,undo)}>{t("Undo dismissal")}</button>}
      <button disabled={busy} className="underline" onClick={()=>hidden?setHidden(undefined):void history()} aria-expanded={!!hidden}>{t("Dismissed jobs")}</button>
    </div>
    {hidden?.length===0 && <p>{t("No dismissed jobs")}</p>}
    {hidden?.map(job=><p key={job.id}>{job.title} · <button disabled={busy} className="underline" onClick={()=>void load(undefined,job.id)}>{t("Restore")}</button></p>)}
    {busy && !items && <LoadingSkeleton label={t("Loading job listings")} shape="cards" count={2} />}
    {busy && items && <p role="status">{t("Loading job listings")}</p>}
    {error && <p role="alert">{t("Could not load recommendations")} <button onClick={() => void load()} className="underline">{t("Retry")}</button></p>}
    {!busy && !error && items?.length === 0 && <p>{t("No more recommendations right now.")}</p>}
    <ul className="mt-3 grid gap-3 md:grid-cols-2">
      {items?.map(job => <li key={job.id} className="min-w-0 rounded-lg border p-4 text-sm [overflow-wrap:anywhere]">
        <div className="flex flex-wrap justify-between gap-2">
          <Link className="font-bold text-emerald-800 underline" href={`/jobseeker/browse/${job.id}`}>{job.title}</Link>
          <span className="font-semibold">{job.score ? job.score + "% " + t("Match") : t("Recently published")}</span>
        </div>
        <p>{job.employer} · {job.location}</p>
        <p>{formatSalary(job.salary.minimum, job.salary.currency, language)} – {formatSalary(job.salary.maximum, job.salary.currency, language)}</p>
        {job.score > 0 && <p className="mt-2 text-emerald-800">{t("Matched on")} · {job.reasons.map(key => t(reasons[key])).join(" · ")}</p>}
        <div className="mt-3 flex flex-wrap gap-4 font-semibold">
          <button disabled={pending.includes(job.id)} aria-pressed={saved.includes(job.id)} onClick={() => toggle(job.id)}>{t(saved.includes(job.id) ? "Remove bookmark" : "Save job")}</button>
          <button className="text-slate-600 underline" disabled={busy} onClick={() => void load(job.id)}>{t("Not interested")}</button>
        </div>
      </li>)}
    </ul>
  </details>;
}
