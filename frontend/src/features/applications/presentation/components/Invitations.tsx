"use client";
import { FilterPresets } from "@/features/employer/presentation/FilterPresets";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";
import Link from "next/link";
type Inbox=operations["candidateInvitations"]["responses"][200]["content"]["application/json"]["data"];
type Items=Inbox["items"];
export function Invitations({employer=false}:{employer?:boolean}){
 const panel=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
   if(employer)return;
   function reveal(){
     if(window.location.hash==="#invitations"&&panel.current){
       panel.current.open=true;
       panel.current.querySelector("summary")?.focus();
     }
   }
   reveal();
   window.addEventListener("hashchange",reveal);
   return ()=>window.removeEventListener("hashchange",reveal);
 },[employer]);
 const t=useJobBoardText();
 const locale=useJobSearchLanguage();
 const [now,tick]=useState(()=>Date.now());
 const path=employer?"/api/v1/employer/talent/invitations":"/api/v1/jobseeker/invitations";
 const [inbox,set]=useState<Inbox>();
 const items=inbox?.items;
 const [filters,filter]=useState<Record<string,string>>({});
 const labels:Record<string,string>={name:employer?"Candidate":"Employer",listing:"Listing",date:"Invited on (Bangkok)",status:"Invitation status"};
 const active=Object.keys(labels).filter(key=>filters[key]);
 function storeFilters(values:Record<string,string>){
   const url=new URL(window.location.href);
   for(const key of ["name","listing","date","status","page"]){
     if(values[key])url.searchParams.set("invite_"+key,values[key]);
     else url.searchParams.delete("invite_"+key);
   }
   window.history.replaceState(window.history.state,"",url);
   filter(values);
 }
 const [error,fail]=useState(false);
 const [busy,wait]=useState(false);
 const [open,setOpen]=useState(false);
 async function load(item?:Items[number],status?:string,values=filters,cursor?:string|null){
  fail(false);wait(true);
  try{
    if(item){
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put(path+"/"+item.member+"/"+item.listing,{status});
    }
    const params=Object.fromEntries(Object.entries(values).filter(([,v])=>v));
    if(cursor)params.cursor=cursor;
    const {data}=await apiClient.get<{data:Inbox}>(path,{params});
    if(values.page&&data.data.page!==Number(values.page)){
      storeFilters({...values,page:data.data.page>1?String(data.data.page):""});
    }
    set(data.data);
  }catch{set(undefined);fail(true);}finally{wait(false);}
 }
 function navigate(values:Record<string,string>,cursor?:string|null){
   storeFilters(values);
   void load(undefined,undefined,values,cursor);
 }
 function removeFilter(key:string){
   const next={...filters};
   delete next[key];
   delete next.page;
   navigate(next);
 }
 function restore(){
   const query=new URLSearchParams(window.location.search);
   navigate(Object.fromEntries(["name","listing","date","status","page"].map(k=>[k,query.get("invite_"+k)??""])));
 }
 const refresh=useEffectEvent(()=>void load());
 useEffect(()=>{
   if(!open||busy||!inbox)return;
   const pending=inbox.items.flatMap(row=>row.status==="pending"&&row.expiresAt?[Date.parse(row.expiresAt)]:[]);
   const next=inbox.nextRefreshAt?Date.parse(inbox.nextRefreshAt):Math.min(...pending);
   if(!Number.isFinite(next))return;
   const remaining=next-Date.now();
   // Back off if a client clock is ahead of the API.
   const delay=remaining<=0?60000:Math.min(60000,remaining);
   const timer=setTimeout(()=>{
     const time=Date.now();
     tick(time);
     if(time>=next)refresh();
   },delay);
   return ()=>clearTimeout(timer);
 },[inbox,now,open,busy]);
 return <details ref={panel} id={employer?undefined:"invitations"} className="rounded-xl border bg-white p-4 text-sm" onToggle={e=>{setOpen(e.currentTarget.open);if(e.currentTarget.open&&!busy){tick(Date.now());restore();}}}>
  <summary className="cursor-pointer font-bold">{t("Job invitations")}</summary>
  <p>{t("Invitations last up to 14 days. Accepting does not submit an application.")}</p>
  <form key={JSON.stringify(filters)} className="flex flex-wrap gap-2 py-2" onSubmit={e=>{
    e.preventDefault();
    navigate(Object.fromEntries(Array.from(new FormData(e.currentTarget),([key,value])=>[key,String(value)])));
  }}>
    {["name","listing","date"].map(key=><label key={key}>{t(labels[key])}
      <input className="block rounded border p-2" type={key==="date"?"date":"text"} maxLength={100} name={key} defaultValue={filters[key]}/>
    </label>)}
    <select aria-label={t("Invitation status")} name="status" defaultValue={filters.status} className="rounded border p-2">
      <option value="">{t("All statuses")}</option>
      {["pending","accepted","declined","cancelled","expired"].map(k=><option key={k} value={k}>{t(k)}</option>)}
    </select>
    <button type="submit" disabled={busy}>{t("Filter invitations")}</button>
    <button type="button" disabled={busy} onClick={event=>{event.currentTarget.form?.reset();navigate({});}}>{t("Clear filters")}</button>
  </form>
  {employer&&<FilterPresets area="invitations" filters={filters} apply={navigate}/>}
  {active.length>0&&<ul aria-label={t("Active filters")} className="flex flex-wrap gap-2 py-2">
   {active.map(key=>{
    const value=key==="status"?t(filters[key]):filters[key];
    const label=t(labels[key])+": "+value;
    return <li key={key}><button type="button" disabled={busy} className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-900" aria-label={t("Remove filter")+" "+label} onClick={()=>removeFilter(key)}>
     {label} <span aria-hidden="true">×</span>
    </button></li>;
   })}
  </ul>}
  {inbox?.counts&&<p>{Object.entries(inbox.counts).map(([k,n])=>t(k)+" "+n).join(" · ")}</p>}
  {inbox&&inbox.lastPage>1&&<div className="flex gap-3">
    <button type="button" disabled={busy||inbox.page===1} onClick={()=>navigate({...filters,page:String(inbox.page-1)})}>{t("Previous")}</button>
    {inbox.page} / {inbox.lastPage}
    <button type="button" disabled={busy||inbox.page===inbox.lastPage} onClick={()=>navigate({...filters,page:String(inbox.page+1)},inbox.nextCursor)}>{t("Next")}</button>
  </div>}
  {error&&<button type="button" onClick={()=>void load()}>{t("Retry")}</button>}
  {items && <fieldset disabled={busy}>
   {employer && <p>{t("Applications from active memberships")} · {inbox.applied} / {Object.values(inbox.counts??{}).reduce((a,b)=>a+b,0)}</p>}
   {!items.length&&<p>{t("No invitations")}</p>}
   {items.map(i=>{
    const left=i.expiresAt?Date.parse(i.expiresAt)-now:Infinity;
    const state=i.status==="pending"&&left<=0?"expired":i.status;
    return <article className="space-y-2 border-t py-2" key={i.member+"-"+i.listing}>
    <strong>{i.title} · {i.name}</strong> · {t(state)} {i.applied&&t("Applied")}
    {i.invitedAt&&<p>{t("Invited on")} · {new Date(i.invitedAt).toLocaleDateString(locale)}</p>}
    {state==="pending"&&i.expiresAt&&<p className={left<=172800000?"font-bold text-amber-800":""}>
     {left<=172800000&&t("Expires soon")} {new Date(i.expiresAt).toLocaleString(locale)} · {Math.ceil(left/86400000)} {t("days remaining")}
    </p>}
    {state==="pending"&&(employer?["cancelled"]:["accepted","declined"]).map(status=>
      <button className="ml-3 underline" key={status} type="button" onClick={()=>void load(i,status)}>{t(({accepted:"Accept invitation",declined:"Decline invitation",cancelled:"Cancel invitation"} as Record<string,string>)[status])}</button>)}
    {!employer&&i.status==="accepted"&&!i.applied&&<Link className="ml-3 underline" href={"/jobseeker/browse/"+i.listing}>{t("View job")}</Link>}
   </article>})}
  </fieldset>}
 </details>;
}
