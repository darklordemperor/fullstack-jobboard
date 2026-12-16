import { useState } from "react";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

type Props = {versions:string[][];restore:(criteria:string[])=>void};
export function RubricComparison({versions,restore}:Readonly<Props>){
 const t=useJobBoardText();
 const latest=versions.length-1;
 const [left,setLeft]=useState(latest-1);
 const [right,setRight]=useState(latest);
 function column(index:number,other:number,previous:boolean){
   const label=previous?"Earlier version":"Comparison version";
   return <section className="min-w-0">
     <label>{t(label)} <select className="rounded border p-1" value={index}
       onChange={e=>(previous?setLeft:setRight)(Number(e.target.value))}>
       {versions.map((_,n)=><option key={n} value={n}>{t("Version")} {n+1}</option>)}
     </select></label>
     <ol className="mt-2 space-y-1">
       {versions[index].map((criterion,i)=>{
         const position=versions[other].indexOf(criterion);
         const change=position<0?(previous?"Removed":"Added"):position!==i?"Moved":"";
         return <li className={change?"rounded bg-amber-50 p-1 break-words":"p-1 break-words"} key={criterion}>
           {i+1}. {criterion} {change&&<strong>· {t(change)}</strong>}
         </li>;
       })}
     </ol>
   </section>;
 }
 return <details className="rounded border p-3">
   <summary className="cursor-pointer font-semibold">{t("Compare template versions")}</summary>
   <div className="my-3 grid gap-4 sm:grid-cols-2">{column(left,right,true)}{column(right,left,false)}</div>
   <button className="underline" type="button" disabled={left===latest} onClick={()=>{
     if(window.confirm(t("Create a new version from the selected criteria?")))restore(versions[left]);
   }}>{t("Restore as new version")} · v{left+1}</button>
 </details>;
}
