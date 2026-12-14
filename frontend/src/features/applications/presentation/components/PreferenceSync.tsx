"use client";
import {useState} from "react";
import {isAxiosError} from "axios";
import {apiClient} from "@/infrastructure/http/apiClient";
import {useJobBoardText} from "@/infrastructure/localization/JobSearchLanguageProvider";
import type {operations} from "@/infrastructure/http/generated/openapi";

type Settings=operations["readPlanningPreferences"]["responses"][200]["content"]["application/json"]["data"];
type Props<K extends "weights"|"calendar">={field:K;value:NonNullable<Settings[K]>;apply:(value:NonNullable<Settings[K]>)=>void};
const uri="/api/v1/jobseeker/planning-preferences";
export function PreferenceSync<K extends "weights"|"calendar">({field,value,apply}:Props<K>){
 const t=useJobBoardText();
 const [version,remember]=useState(0);
 const [busy,wait]=useState(false);
 const [status,message]=useState("");
 async function sync(save:boolean){
   wait(true);
   try{
     if(save){
       await apiClient.get("/sanctum/csrf-cookie");
       const result=await apiClient.put(uri,{version,[field]:value});
       remember(result.data.data.version);
       message("Saved");
     }else{
       const account:Settings=(await apiClient.get(uri)).data.data;
       remember(account.version);
       const saved=account[field];
       if(saved!=null)apply(saved);
       message(saved==null?"No account preferences yet":"Account preferences loaded");
     }
   }catch(error){
     message(isAxiosError(error)&&error.response?.status===409?"Settings changed elsewhere. Load account settings first.":"Sync unavailable. Local settings are unchanged.");
   }finally{wait(false);}
 }
 return <div className="my-2 flex flex-wrap gap-3 text-sm">
  <button type="button" className="underline" disabled={busy} onClick={()=>void sync(false)}>{t("Load account settings")}</button>
  <button type="button" className="underline" disabled={busy} onClick={()=>void sync(true)}>{t("Save to account")}</button>
  <span role="status">{t(status)}</span>
 </div>;
}
