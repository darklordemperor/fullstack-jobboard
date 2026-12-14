"use client";
import {PreferenceSync} from "./PreferenceSync";
import { useState } from "react";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const factors=["Salary","Benefits","Location","Work arrangement"];
const levels=[0,1,2,3,4,5];
const defaults=[3,3,3,3];
function readWeights(key:string){
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(key)??"null");
    if(Array.isArray(saved)&&saved.length===4&&saved.every(v=>levels.includes(v)))return saved as number[];
  }catch{ /* Private browsing may block storage. */ }
  return defaults;
}
export function score(weights:number[],ratings:number[]){
  const possible=weights.reduce((sum,v)=>sum+5*v,0);
  const points=weights.reduce((sum,v,i)=>sum+v*ratings[i],0);
  return possible ? points+" / "+possible+" · "+Math.round(100*points/possible)+"%" : "—";
}
type Offers={id:number;title:string;company:string}[];
export function OfferScoring({offers}:{offers:Offers}){
  const user=useAuthStore(s=>s.user?.id);
  return user ? <Preferences key={user} offers={offers} storageKey={"offer-weights:v1:"+user}/> : null;
}
function Preferences({offers,storageKey}:{offers:Offers;storageKey:string}){
  const t=useJobBoardText();
  const [weights,set]=useState(()=>readWeights(storageKey));
  const [ratings,rate]=useState<Record<number,number[]>>({});
  const [error,fail]=useState(false);
  function save(next:number[]){
    set(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));fail(false);}catch{fail(true);}
  }
  function control(name:string,value:number,change:(v:number)=>void){
    return <select className="rounded border p-2" aria-label={name} value={value} onChange={e=>change(Number(e.target.value))}>
      {levels.map(v=><option key={v}>{v}</option>)}
    </select>;
  }
  return <details className="mt-4 border-t py-3">
    <summary className="cursor-pointer font-bold">{t("Personal fit score")}</summary>
    <p>{t("Rate each offer from 0 to 5. Scores divide weighted ratings by the maximum. Only importance can sync across devices.")}</p>
    <button type="button" className="my-2 underline" onClick={()=>{
      if(window.confirm(t("Restore default importance?"))) save(defaults);
    }}>{t("Reset importance")}</button>
    {error&&<p role="alert">{t("Preferences could not be saved.")}</p>}
    <PreferenceSync field="weights" value={weights} apply={save}/>
    <table className="w-full text-left"><thead><tr><th>{t("Factor")}</th><th>{t("Importance")}</th>
      {offers.map(o=><th key={o.id}>{o.title} · {o.company}
        <button type="button" className="block font-normal underline" onClick={()=>{
          if(window.confirm(t("Clear ratings for this offer?")))rate({...ratings,[o.id]:[0,0,0,0]});
        }}>{t("Clear ratings")}</button></th>)}</tr></thead>
      <tbody>{factors.map((factor,i)=><tr key={factor}>
        <th>{t(factor)}</th><td>{control(t(factor)+" · "+t("Importance"),weights[i],v=>{
          save(weights.map((w,k)=>k===i?v:w));
        })}</td>
        {offers.map(o=><td key={o.id}>{control(t(factor)+" · "+o.company+" · "+o.title,ratings[o.id]?.[i]??0,v=>{
          const next=[...(ratings[o.id]??[0,0,0,0])];next[i]=v;
          rate({...ratings,[o.id]:next});
        })}<span className="ml-2 text-xs">{weights[i]} × {ratings[o.id]?.[i]??0} = {weights[i]*(ratings[o.id]?.[i]??0)}</span></td>)}
      </tr>)}</tbody>
      <tfoot><tr><th colSpan={2}>{t("Weighted score")}</th>
        {offers.map(o=><td key={o.id} aria-live="polite">{score(weights,ratings[o.id]??[0,0,0,0])}</td>)}
      </tr></tfoot>
    </table>
  </details>;
}
