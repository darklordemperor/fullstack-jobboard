"use client";
import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";
import Link from "next/link";
type Items=operations["candidateInvitations"]["responses"][200]["content"]["application/json"]["data"]["items"];
export function Invitations({employer=false}:{employer?:boolean}){
 const t=useJobBoardText();
 const path=employer?"/api/v1/employer/talent/invitations":"/api/v1/jobseeker/invitations";
 const [items,set]=useState<Items>();
 const [error,fail]=useState(false);
 const [busy,wait]=useState(false);
 async function load(item?:Items[number],status?:string){
  fail(false);wait(true);
  try{
    if(item){
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put(path+"/"+item.member+"/"+item.listing,{status});
    }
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
   {items.map(i=><article className="space-y-2 border-t py-2" key={i.member+"-"+i.listing}>
    <strong>{i.title} · {i.name}</strong> · {t(i.status)} {i.applied&&t("Applied")}
    {i.status==="pending"&&(employer?["cancelled"]:["accepted","declined"]).map(status=>
      <button className="ml-3 underline" key={status} type="button" onClick={()=>void load(i,status)}>{t(({accepted:"Accept invitation",declined:"Decline invitation",cancelled:"Cancel invitation"} as Record<string,string>)[status])}</button>)}
    {!employer&&i.status==="accepted"&&!i.applied&&<Link className="ml-3 underline" href={"/jobseeker/browse/"+i.listing}>{t("View job")}</Link>}
   </article>)}
  </fieldset>}
 </details>;
}
