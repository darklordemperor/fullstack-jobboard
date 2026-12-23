import {apiClient} from "@/infrastructure/http/apiClient";
import {useJobBoardText} from "@/infrastructure/localization/JobSearchLanguageProvider";
import {useState} from "react";
const path="/api/v1/jobseeker/history-setting";
export function HistorySetting(){
const t=useJobBoardText();
const [enabled,setEnabled]=useState<boolean>(),[busy,setBusy]=useState(false),[error,setError]=useState(false);
async function update(value?:boolean){
setBusy(true);setError(false);
try{
if(value!==undefined)await apiClient.get("/sanctum/csrf-cookie");
const result=value===undefined?await apiClient.get(path):await apiClient.put(path,{enabled:value});
setEnabled(result.data.data.enabled);
}catch{setError(true)}finally{setBusy(false)}
}
return <details className="mx-6 my-3 text-sm" onToggle={e=>{if(e.currentTarget.open)void update()}}>
<summary className="cursor-pointer font-semibold">{t("Viewing history")}</summary>
{enabled!==undefined&&<label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={enabled} disabled={busy} onChange={e=>void update(e.target.checked)}/>{t("Remember jobs I view on all devices")}</label>}
<p>{t("Pausing keeps existing visits. Clear them in Recently viewed.")}</p>
{error&&<button onClick={()=>void update()}>{t("Retry")}</button>}
</details>
}