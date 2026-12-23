import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Response = operations["listRecruiterFilters"]["responses"][200]["content"]["application/json"];
type Filters = Record<string,string>;
type Props = {area:"overdue"|"pool"|"invitations";filters:Filters;apply:(filters:Filters)=>void};
const button="rounded border px-3 py-1 font-medium text-emerald-800 disabled:opacity-50";

export function FilterPresets({area,filters,apply}:Readonly<Props>){
 const t=useJobBoardText();
 const [items,setItems]=useState<Response["data"]["items"]>([]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [name,setName]=useState("");
 const applied=Object.fromEntries(Object.entries(filters).filter(([key,value])=>key!=="page"&&value));
 async function request(method:"get"|"post"|"patch"|"delete",id?:number,label?:string){
   setBusy(true);
   setNotice("");
   try{
     const uri="/api/v1/employer/workday/filters";
     if(method!=="get") await apiClient.get("/sanctum/csrf-cookie");
     const response=await apiClient.request<Response>({method,url:id?uri+"/"+id:uri,
       params:{area},data:method==="post"?{name:label,filters:applied}:method==="patch"?{name:label}:undefined});
     setItems(response.data.data.items);
     if(method==="post")setName("");
   }catch{setNotice("Could not load or update filters. Check the name and try again.");}
   finally{setBusy(false);}
 }
 return <details className="my-2 text-sm" onToggle={e=>{if(e.currentTarget.open)void request("get");}}>
  <summary className="cursor-pointer font-semibold">{t("Saved filters")}</summary>
  <fieldset disabled={busy} className="grid gap-2 py-2">
   <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void request("post",undefined,name.trim());}}>
    <input className="rounded border p-2" aria-label={t("Filter name")} placeholder={t("Filter name")} maxLength={60} value={name} onChange={e=>setName(e.target.value)}/>
    <button type="submit" disabled={!name.trim()||!Object.keys(applied).length} className={button}>{t("Save applied filters")}</button>
   </form>
   {items.map(item=><div key={item.id} className="flex flex-wrap items-center gap-2">
    <button type="button" className="font-bold underline" onClick={()=>apply(item.filters)}>{item.name}</button>
    <button type="button" className={button} onClick={()=>{const next=window.prompt(t("Filter name"),item.name)?.trim();if(next)void request("patch",item.id,next);}}>{t("Rename")}</button>
    <button type="button" className={button} onClick={()=>{if(window.confirm(t("Delete saved filter?")))void request("delete",item.id);}}>{t("Delete")}</button>
   </div>)}
  </fieldset>
  {notice&&<p role="alert">{t(notice)}</p>}
 </details>;
}
