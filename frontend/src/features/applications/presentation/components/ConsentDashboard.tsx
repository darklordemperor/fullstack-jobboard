"use client";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Memberships=operations["activeConsents"]["responses"][200]["content"]["application/json"]["data"]["items"];
const path="/api/v1/jobseeker/consents";
export function ConsentDashboard(){
  const panel=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    function reveal(){
      if(panel.current && /^#consent-[0-9]+$/.test(window.location.hash)){
        panel.current.open=true;
        document.getElementById(window.location.hash.slice(1))?.focus();
      }
    }
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const t=useJobBoardText();
  const language=useJobSearchLanguage();
  const [items,set]=useState<Memberships>();
  const [busy,wait]=useState(false);
  const [error,fail]=useState(false);
  async function load(id?:number,renew=false){
    wait(true);fail(false);
    try{
      if(id){
        await apiClient.get("/sanctum/csrf-cookie");
        if(renew) await apiClient.put(path+"/"+id);
        else await apiClient.delete(path+"/"+id);
      }
      set((await apiClient.get(path)).data.data.items);
    } catch {fail(true);set(undefined);} finally {wait(false);}
  }
  useEffect(()=>{if(items&&window.location.hash.startsWith("#consent-"))document.getElementById(window.location.hash.slice(1))?.focus();},[items]);
  const date=(value:string)=>new Date(value).toLocaleDateString(language,{timeZone:"Asia/Bangkok"});
  return <details ref={panel} className="rounded-xl border bg-white p-4 text-sm" onToggle={e=>{if(e.currentTarget.open)void load();}}>
    <summary className="cursor-pointer font-bold">{t("Talent pool privacy")}</summary>
    {error && <button type="button" onClick={()=>void load()}>{t("Retry")}</button>}
    {items?.length===0 && <p>{t("No active memberships")}</p>}
    <fieldset disabled={busy}>{items?.map(m=><article id={"consent-"+m.id} tabIndex={-1} key={m.id} className="space-y-2 border-t py-3">
      <h3 className="font-bold">{m.employer}</h3>
      <p>{date(m.since)} – {date(m.expires)} · {m.days} {t("days remaining")}</p>
      <button type="button" className="mr-4 font-bold text-emerald-800" onClick={()=>void load(m.id,true)}>{t("Renew for 90 days")}</button>
      <button type="button" className="text-rose-800 underline" onClick={()=>{if(window.confirm(t("Remove this membership and all team notes?")))void load(m.id);}}>{t("Withdraw consent")}</button>
    </article>)}</fieldset>
  </details>;
}
