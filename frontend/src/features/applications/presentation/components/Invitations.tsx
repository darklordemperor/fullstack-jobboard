"use client";
import { useEffect, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";
import Link from "next/link";
type Items=operations["candidateInvitations"]["responses"][200]["content"]["application/json"]["data"]["items"];
export function Invitations({employer=false}:{employer?:boolean}){
 const t=useJobBoardText();
 const locale=useJobSearchLanguage();
 const [now,tick]=useState(()=>Date.now());
 const path=employer?"/api/v1/employer/talent/invitations":"/api/v1/jobseeker/invitations";
 const [items,set]=useState<Items>();
 const [error,fail]=useState(false);
 const [busy,wait]=useState(false);
 useEffect(()=>{
   const pending=items?.filter(i=>i.status==="pending"&&i.expiresAt&&Date.parse(i.expiresAt)>now);
   if(!pending?.length)return;
   const remaining=Math.min(...pending.map(i=>Date.parse(i.expiresAt!)-now));
   const timer=setTimeout(()=>tick(Date.now()),Math.min(60000,remaining));
   return ()=>clearTimeout(timer);
 },[items,now]);
 async function load(item?:Items[number],status?:string){
  fail(false);wait(true);
  try{
    if(item){
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put(path+"/"+item.member+"/"+item.listing,{status});
    }
    tick(Date.now());
    set((await apiClient.get(path)).data.data.items);
  }catch{set(undefined);fail(true);}finally{wait(false);}
 }
 return <details className="rounded-xl border bg-white p-4 text-sm" onToggle={e=>{if(e.currentTarget.open)void load();}}>
  <summary className="cursor-pointer font-bold">{t("Job invitations")}</summary>
  <p>{t("Invitations last up to 14 days. Accepting does not submit an application.")}</p>
  {error&&<button type="button" onClick={()=>void load()}>{t("Retry")}</button>}
  {items && <fieldset disabled={busy}>
   {employer && <p>{t("Applications from active memberships")} · {items.filter(i=>i.applied).length} / {items.length}</p>}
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
