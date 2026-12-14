"use client";
import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Library=operations["rubricLibrary"]["responses"][200]["content"]["application/json"]["data"];
type Template=Library["items"][number];
const uri="/api/v1/employer/interviews/rubric-library";
export function RubricLibrary({apply}:{apply:(value:string)=>void}){
 const t=useJobBoardText();
 const [result,set]=useState<Library>();
 const [query,search]=useState("");
 const [source,select]=useState<Template>();
 const [name,rename]=useState("");
 const [criteria,edit]=useState("");
 const [busy,wait]=useState(false);
 const [notice,tell]=useState("");
 function pick(row?:Template,index=0){
   select(row);
   rename(row?.name??"");
   edit(row?.versions[index].join("\n")??"");
 }
 async function load(page=1,write=false,archive=false){
   wait(true);tell("");
   try{
     if(write){
       const version=source?.name===name.trim()?source.versions.length:0;
       await apiClient.get("/sanctum/csrf-cookie");
       await apiClient.post(uri,{name:name.trim(),version,archive,criteria:criteria.split("\n").map(v=>v.trim()).filter(Boolean)});
       pick();tell("Saved");
     }
     set((await apiClient.get(uri,{params:{page,search:query}})).data.data);
   }catch{tell("Check template name, version and criteria. Refresh to retry.");}
   finally{wait(false);}
 }
 return <details className="rounded border p-3" onToggle={e=>{if(e.currentTarget.open)void load();}}>
  <summary className="font-bold">{t("Scorecard library")}</summary>
  <fieldset disabled={busy} className="grid gap-2">
   <form onSubmit={e=>{e.preventDefault();void load();}}>
    <input className="rounded border p-2" aria-label={t("Find a template")} maxLength={100} value={query} onChange={e=>search(e.target.value)}/>
    <button type="submit" className="ml-2 underline">{t("Search")}</button>
   </form>
   {result?.items.map(row=><div key={row.id}>
    <button className="font-bold underline" type="button" onClick={()=>pick(row,row.versions.length-1)}>{row.name}</button>
    {row.versions.map((_,i)=><button className="ml-2 rounded border px-2" key={i} type="button" onClick={()=>pick(row,i)}>v{i+1}</button>)}
   </div>)}
   {result&&result.lastPage>1&&<div>
     <button type="button" disabled={result.page===1} onClick={()=>void load(result.page-1)}>{t("Previous")}</button>
     <button type="button" disabled={result.page===result.lastPage} onClick={()=>void load(result.page+1)}>{t("Next")}</button>
   </div>}
   <form className="grid gap-2" onSubmit={e=>{e.preventDefault();void load(1,true);}}>
    <label>{t("Template name")}<input className="block rounded border p-2" required maxLength={100} value={name} onChange={e=>rename(e.target.value)}/></label>
    <label>{t("Template criteria, one per line")}<textarea className="block w-full border" required value={criteria} onChange={e=>edit(e.target.value)}/></label>
    <button type="submit">{t(source?.name===name.trim()?"Save new version":"Save as new template")}</button>
   </form>
   <button type="button" disabled={!criteria.trim()} onClick={()=>apply(criteria)}>{t("Copy into position rubric")}</button>
   {source&&<button type="button" onClick={()=>{select(undefined);rename("");}}>{t("Duplicate")}</button>}
   {source?.name===name.trim()&&<button type="button" onClick={()=>{if(window.confirm(t("Archive this template?")))void load(1,true,true);}}>{t("Archive")}</button>}
  </fieldset>
  <p role="status">{t(notice)}</p>
 </details>;
}
