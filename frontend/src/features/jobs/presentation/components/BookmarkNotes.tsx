import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useRef, useState } from "react";
const path = "/api/v1/jobseeker/notes";
type Row = { version?:string; draft?:{note:string|null;priority:string}|null; id: number; title: string; note: string | null; priority: string };
export function BookmarkNotes() {
  const t = useJobBoardText();
  const [rows, setRows] = useState<Row[]>([]),
    [priority, filter] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [drafts,setDrafts]=useState<Record<number,Row>>({});
  const pending = useRef<Record<number,Promise<void>>>({});
  const timers = useRef<Record<number,ReturnType<typeof setTimeout>>>({});
  const versions = useRef<Record<number,string>>({});
  const [conflict,setConflict]=useState(false);
  function persist(row: Row, mode:"save"|"draft"|"discard") {
    const id=row.id;
    clearTimeout(timers.current[id]);
    const task=Promise.resolve(pending.current[id]).catch(()=>{}).then(async()=>{
      await apiClient.get("/sanctum/csrf-cookie");
      const result=await apiClient.put(path+"/"+id,{note:row.note,priority:row.priority,mode,version:versions.current[id]});
      if(result.data?.data?.version)versions.current[id]=result.data.data.version;
    });
    pending.current[id]=task;
    return task;
  }
  function failure(error:unknown){
    const changed=(error as {response?:{status:number}})?.response?.status===409;
    if(changed)setConflict(true);
    setMessage(changed?"Bookmark changed elsewhere. Copy your edits before reloading.":"Could not update notes");
  }
  function change(row:Row) {
    setDrafts(old=>({...old,[row.id]:row}));
    clearTimeout(timers.current[row.id]);
    setMessage("");
    timers.current[row.id]=setTimeout(()=>{
      void persist(row,"draft").then(()=>setMessage("Draft saved")).catch(failure);
    },400);
  }
  useEffect(()=>{
    const active=timers.current;
    return ()=>Object.values(active).forEach(clearTimeout);
  },[]);
  function discard(id:number){setDrafts(old=>{const next={...old};delete next[id];return next})}
  useEffect(()=>{
    if(!Object.keys(drafts).length)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[drafts]);
  const levels = ["high", "normal", "low"].map((p) => (
    <option key={p} value={p}>
      {t({ high: "High", normal: "Normal", low: "Low" }[p] ?? p)}
    </option>
  ));
  async function sync(job?: Row,remove=false) {
    setBusy(true);
    setMessage("");
    try {
      if (job) {
        await persist(job,remove?"discard":"save");
        discard(job.id);
        setMessage(remove?"Draft discarded":"Note saved");
        setRows(old=>old.map(x=>x.id===job.id?{...job,draft:null}:x));
      } else {
        const items:Row[]=(await apiClient.get(path)).data.data.items;
        const restored:Record<number,Row>={};
        for(const item of items) {
          if(item.version) versions.current[item.id]=item.version;
          if(item.draft)restored[item.id]={...item,...item.draft};
        }
        setRows(items); setDrafts(restored);setConflict(false);
        if(Object.keys(restored).length)setMessage("Draft restored");
      }
    } catch(error) {
      failure(error);
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter((x) => !priority || x.priority === priority);
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open && !Object.keys(drafts).length) void sync();
      }}
    >
      <summary className="cursor-pointer font-semibold text-emerald-900">
        {t("Private bookmark notes")}
      </summary>
      <label>
        {t("Filter priority")}{" "}
        <select className="my-3 rounded border p-2" value={priority} onChange={(e) => filter(e.target.value)}>
          <option value="">{t("All")}</option>
          {levels}
        </select>
      </label>
      <p role="status">{message ? t(message) : !busy && !visible.length ? t("No bookmarks here") : ""}</p>
      {conflict && <button type="button" onClick={()=>{if(window.confirm(t("Discard unsaved changes?")))void sync()}}>{t("Reload saved notes")}</button>}
      {visible.map((row) => (
        <form
          className="grid gap-2 border-t py-3"
          key={row.id}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void sync({
              ...row,
              note: String(data.get("note")).trim() || null,
              priority: String(data.get("priority")),
            });
          }}
        >
          <label className="grid gap-1 font-semibold">
            {row.title}
            <textarea
              name="note"
              className="rounded border p-2 font-normal"
              disabled={busy} value={(drafts[row.id]??row).note??""} onChange={e=>change({...(drafts[row.id]??row),note:e.target.value})}
              maxLength={2000}
            />
          </label>
          <div className="flex flex-wrap gap-4">
            <label>
              {t("Priority")}{" "}
              <select disabled={busy} name="priority" value={(drafts[row.id]??row).priority} onChange={e=>change({...(drafts[row.id]??row),priority:e.target.value})}>
                {levels}
              </select>
            </label>
            <button disabled={busy} className="font-bold text-emerald-800">
              {t("Save note")}
            </button>
            {drafts[row.id] && <button type="button" disabled={busy} onClick={()=>{if(window.confirm(t("Discard unsaved changes?"))) void sync(row,true)}}>{t("Discard draft")}</button>}
            {row.note && (
              <button
                disabled={busy}
                type="button"
                className="text-red-700"
                onClick={() => {if(!drafts[row.id]||window.confirm(t("Discard unsaved changes?")))void sync({ ...row, note: null })}}
              >
                {t("Delete note")}
              </button>
            )}
          </div>
        </form>
      ))}
    </details>
  );
}
