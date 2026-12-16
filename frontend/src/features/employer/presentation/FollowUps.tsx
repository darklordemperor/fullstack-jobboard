"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Result=operations["listFollowUps"]["responses"][200]["content"]["application/json"];
const path="/api/v1/employer/workday/follow-ups";
const control="rounded border p-2";
export function FollowUps({application}:{application?:number}){
 const t=useJobBoardText();
 const locale=useJobSearchLanguage();
 const panel=useRef<HTMLDetailsElement>(null);
 const [result,setResult]=useState<Result["data"]>();
 const [completed,setCompleted]=useState(false);
 const [page,setPage]=useState(1);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 useEffect(()=>{
   function reveal(){
     if(panel.current&&window.location.hash==="#follow-ups"){
       panel.current.open=true;
       panel.current.querySelector("summary")?.focus();
     }
   }
   reveal();
   window.addEventListener("hashchange",reveal);
   return ()=>window.removeEventListener("hashchange",reveal);
 },[]);
 async function load(next=1,done=completed,change?:()=>Promise<void>){
   setBusy(true);
   setError(false);
   try{
     if(change){await apiClient.get("/sanctum/csrf-cookie");await change();}
     const {data}=await apiClient.get<Result>(path,{params:{application,page:next,completed:Number(done)}});
     setResult(data.data);
     setCompleted(done);
     setPage(next);
   }catch{setError(true);setResult(undefined);}
   finally{setBusy(false);}
 }
 function create(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=event.currentTarget;
   const fields=Object.fromEntries(new FormData(form));
   void load(1,false,async()=>{await apiClient.post(path,{...fields,application});form.reset();});
 }
 const dates=new Intl.DateTimeFormat(locale,{timeZone:"Asia/Bangkok",dateStyle:"medium",timeStyle:"short"});
 return <details ref={panel} id="follow-ups" className="rounded-xl border bg-white p-4 text-sm" onToggle={e=>{if(e.currentTarget.open&&!busy)void load();}}>
  <summary className="cursor-pointer font-semibold">{t("My private follow-ups")}</summary>
  <fieldset disabled={busy} className="mt-3 grid gap-3">
   {application&&<form className="grid gap-2" onSubmit={create}>
    <label>{t("Follow-up task")}<input className={control+" block w-full"} name="task" maxLength={240} required pattern=".*\S.*"/></label>
    <div className="flex flex-wrap items-end gap-2">
     <label>{t("Due in Bangkok")} <input className={control} type="datetime-local" name="dueAt" required/></label>
     <select className={control} aria-label={t("Priority")} name="priority">
      <option value="normal">{t("Normal")}</option><option value="high">{t("High")}</option><option value="low">{t("Low")}</option>
     </select>
     <button className={control} type="submit">{t("Add follow-up")}</button>
    </div>
    <p>{t("Due reminders use your deadline notification settings.")}</p>
   </form>}
   <label><input type="checkbox" checked={completed} onChange={e=>void load(1,e.target.checked)}/> {t("Show completed follow-ups")}</label>
   {error&&<p role="alert">{t("Check the due time and try again.")} <button type="button" onClick={()=>void load()}>{t("Retry")}</button></p>}
   {result?.items.length===0&&<p>{t("No follow-ups")}</p>}
   {result?.items.map(row=><article className="grid gap-1 border-t pt-2" key={row.id}>
    <strong className="break-words">{row.task}</strong>
    <p>{t(row.priority==="high"?"High":row.priority==="low"?"Low":"Normal")} · {dates.format(new Date(row.dueAt))} · {t("Bangkok time")}</p>
    {!application&&<Link className="underline" href={"/employer/applications/"+row.application+"#follow-ups"}>{t("Application")} #{row.application}</Link>}
    {row.completedAt?<p>{t("Completed")} · {dates.format(new Date(row.completedAt))}</p>:
     <button type="button" className={control+" justify-self-start"} onClick={()=>void load(1,false,async()=>{await apiClient.patch(path+"/"+row.id);})}>{t("Mark complete")}</button>}
   </article>)}
   {result&&result.lastPage>1&&<div className="flex gap-3">
    <button type="button" disabled={page===1} onClick={()=>void load(page-1)}>{t("Previous")}</button>
    <button type="button" disabled={page===result.lastPage} onClick={()=>void load(page+1)}>{t("Next")}</button>
   </div>}
  </fieldset>
 </details>;
}
