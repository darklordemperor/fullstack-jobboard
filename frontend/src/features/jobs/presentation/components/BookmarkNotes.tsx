import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useRef, useState } from "react";
const path = "/api/v1/jobseeker/notes";
type Row = { version?:string; draft?:{note:string|null;priority:string}|null; id: number; title: string; note: string | null; priority: string };
export function BookmarkNotes({accountId}:{accountId?:number}) {
  const recoveryKey = (id:number) => `bookmark.pending.${accountId}.${id}`;
  function remember(row:Row){
    if(!accountId || !versions.current[row.id])return;
    try{
      sessionStorage.setItem(recoveryKey(row.id),JSON.stringify({version:versions.current[row.id],note:row.note,priority:row.priority}));
    }catch{/* The server autosave remains available without browser storage. */}
  }
  function forget(id:number){
    if(!accountId)return;
    try{sessionStorage.removeItem(recoveryKey(id))}catch{/* Storage may be blocked. */}
  }
  function recover(row:Row):Row|undefined{
    if(!accountId || !row.version)return;
    try{
      const pending=JSON.parse(sessionStorage.getItem(recoveryKey(row.id))??"null");
      if(!pending || typeof pending.version!=="string" || !["normal","high","low"].includes(pending.priority)
        || !(pending.note===null || (typeof pending.note==="string" && pending.note.length<=2000)))return;
      return {...row,note:pending.note,priority:pending.priority,version:pending.version};
    }catch{return}
  }
  const t = useJobBoardText();
  const [rows, setRows] = useState<Row[]>([]),
    [priority, filter] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [drafts,setDrafts]=useState<Record<number,Row>>({});
  const pending = useRef<Record<number,Promise<void>>>({});
  const timers = useRef<Record<number,ReturnType<typeof setTimeout>>>({});
  const queued = useRef(new Map<number, () => void>());
  const versions = useRef<Record<number,string>>({});
  const [conflicts,setConflicts]=useState<Record<number,Row|null>>({});
  const generations=useRef<Record<number,number>>({});
  function clearConflict(id:number){
    setConflicts(old=>{const next={...old};delete next[id];return next});
  }
  async function compare(id:number){
    clearTimeout(timers.current[id]);
    queued.current.delete(id);
    const sequence=(generations.current[id]??0)+1;
    generations.current[id]=sequence;
    setConflicts(old=>({...old,[id]:null}));
    try{
      const rows:Row[]=(await apiClient.get(path)).data.data.items;
      if(sequence!==generations.current[id])return;
      const current=rows.find(row=>row.id===id);
      if(!current?.version)throw new Error("missing");
      setConflicts(old=>({...old,[id]:current}));
      setMessage("Review competing edits");
    }catch{setMessage("Could not update notes")}
  }
  async function acceptServer(server:Row){
    setBusy(true);
    try{
      const current:Row|undefined=(await apiClient.get(path)).data.data.items.find((row:Row)=>row.id===server.id);
      if(!current || current.version!==server.version){await compare(server.id);return}
      versions.current[server.id]=server.version!;
      setRows(old=>old.map(row=>row.id===server.id?server:row));
      forget(server.id);
      discard(server.id);
      if(server.draft)setDrafts(old=>({...old,[server.id]:{...server,...server.draft}}));
      clearConflict(server.id);
      setMessage("Server version restored");
    }catch{setMessage("Could not update notes")}finally{setBusy(false)}
  }
  function persist(row: Row, mode:"save"|"draft"|"discard") {
    const id=row.id;
    clearTimeout(timers.current[id]);
    queued.current.delete(id);
    const task=Promise.resolve(pending.current[id]).catch(()=>{}).then(async()=>{
      await apiClient.get("/sanctum/csrf-cookie");
      const result=await apiClient.put(path+"/"+id,{note:row.note,priority:row.priority,mode,version:versions.current[id]});
      if(result.data?.data?.version)versions.current[id]=result.data.data.version;
      if(pending.current[id]===task && !queued.current.has(id))forget(id);
    });
    pending.current[id]=task;
    return task;
  }
  function failure(error:unknown,id?:number){
    const changed=(error as {response?:{status:number}})?.response?.status===409;
    if(changed && id){void compare(id);return}
    setMessage("Could not update notes");
  }
  function change(row:Row) {
    setDrafts(old=>({...old,[row.id]:row}));
    clearTimeout(timers.current[row.id]);
    setMessage("");
    remember(row);
    if(row.id in conflicts){setMessage("Review competing edits");return;}
    setMessage("Saving…");
    const flush = () => {
      const saving=persist(row,"draft");
      void saving.then(()=>{
        if (pending.current[row.id]===saving && !queued.current.has(row.id)) setMessage("Draft saved");
      }).catch(error=>failure(error,row.id));
    };
    queued.current.set(row.id,flush);
    timers.current[row.id]=setTimeout(flush,400);
  }
  useEffect(()=>{
    const edits=queued.current;
    const flush=()=>edits.forEach(save=>save());
    const hidden=()=>{if(document.visibilityState==="hidden") flush()};
    document.addEventListener("visibilitychange",hidden);
    window.addEventListener("pagehide",flush);
    return ()=>{
      document.removeEventListener("visibilitychange",hidden);
      window.removeEventListener("pagehide",flush);
      flush();
    };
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
        clearConflict(job.id);
        discard(job.id);
        setMessage(remove?"Draft discarded":"Note saved");
        setRows(old=>old.map(x=>x.id===job.id?{...job,draft:null}:x));
      } else {
        const items:Row[]=(await apiClient.get(path)).data.data.items;
        const restored:Record<number,Row>={};
        const stale:Record<number,Row>={};
        for(const item of items) {
          if(item.version) versions.current[item.id]=item.version;
          if(item.draft)restored[item.id]={...item,...item.draft};
          const local=recover(item);
          if(local){
            restored[item.id]=local;
            if(local.version!==item.version)stale[item.id]=item;
          }
        }
        setRows(items); setDrafts(restored);setConflicts(stale);
        if(Object.keys(stale).length)setMessage("Review competing edits");
        else if(Object.keys(restored).length)setMessage("Draft restored");
      }
    } catch(error) {
      failure(error,job?.id);
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter((x) => !priority || x.priority === priority);
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open && !Object.keys(drafts).length && !Object.keys(conflicts).length) void sync();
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
      {visible.map((row) => (
        <form
          className="grid gap-2 border-t py-3"
          key={row.id}
          onSubmit={(e) => {
            e.preventDefault();
            if(row.id in conflicts)return;
            const data = new FormData(e.currentTarget);
            void sync({
              ...row,
              note: String(data.get("note")).trim() || null,
              priority: String(data.get("priority")),
            });
          }}
        >
          {row.id in conflicts && <div className="grid gap-3 rounded border border-amber-400 p-3 sm:grid-cols-2">
            <div><strong>{t("Your edits")}</strong>
              <p className="whitespace-pre-wrap break-words">{(drafts[row.id]??row).note||"—"}</p>
              <p>{(drafts[row.id]??row).priority}</p>
            </div>
            <div><strong>{t("Server version")}</strong>
              {conflicts[row.id] && <>
                <p className="whitespace-pre-wrap break-words">{(conflicts[row.id]?.draft??conflicts[row.id])?.note||"—"}</p>
                <p>{(conflicts[row.id]?.draft??conflicts[row.id])?.priority}</p>
              </>}
              <button className="underline" type="button" disabled={busy} onClick={()=>void compare(row.id)}>{t("Refresh comparison")}</button>
            </div>
            {conflicts[row.id] && <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="button" disabled={busy} onClick={()=>void acceptServer(conflicts[row.id]!)}>{t("Keep server version")}</button>
              <button type="button" disabled={busy} onClick={()=>{
                const server=conflicts[row.id]!;
                const local=drafts[row.id]??row;
                const merged=[local.note,(server.draft??server).note].filter(Boolean).join("\n");
                change({...local,note:merged});
              }}>{t("Combine in editor")}</button>
              <button type="button" className="font-bold underline" disabled={busy||((drafts[row.id]??row).note?.length??0)>2000} onClick={()=>{
                versions.current[row.id]=conflicts[row.id]!.version!;
                void sync(drafts[row.id]??row);
              }}>{t("Save my version")}</button>
              <span>{(drafts[row.id]??row).note?.length??0}/2000</span>
            </div>}
          </div>}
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
            {!(row.id in conflicts) && <>
            <button type="submit" disabled={busy} className="font-bold text-emerald-800">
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
            </>}
          </div>
        </form>
      ))}
    </details>
  );
}
