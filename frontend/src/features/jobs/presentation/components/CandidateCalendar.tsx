import {PreferenceSync} from "@/features/applications/presentation/components/PreferenceSync";
import Link from "next/link";
import { apiClient } from "@/infrastructure/http/apiClient";
import {
  useJobBoardText,
  useJobSearchLanguage,
} from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";

type Entry = { href?:string; key: string; kind: string; title: string; start: string; minutes: number };
const eventTypes = ["Application deadline", "Response deadline", "Interview"];
const timeZone = "Asia/Bangkok";
const day = (date: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone }).format(date);
const stamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z/, "Z");
function fold(line: string) {
  let bytes = 0,
    result = "";
  for (const c of line) {
    const size = new TextEncoder().encode(c).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    bytes += size;
    result += c;
  }
  return result;
}
export function calendarFile(rows: Entry[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JobBoard//Calendar//EN"];
  for (const event of rows) {
    const start = new Date(event.start);
    const end = new Date(+start + (event.minutes || 1440) * 60000);
    const summary = (event.kind + " · " + event.title).replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + event.key + "@jobboard",
      "DTSTAMP:" + stamp(new Date()),
      "SUMMARY:" + summary,
      event.minutes ? "DTSTART:" + stamp(start) : "DTSTART;VALUE=DATE:" + stamp(start).slice(0, 8),
      event.minutes ? "DTEND:" + stamp(end) : "DTEND;VALUE=DATE:" + stamp(end).slice(0, 8),
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
function dateKey(e: Entry) {
  return e.minutes ? day(new Date(e.start)) : e.start;
}
export function CandidateCalendar({accountId}: {accountId?: number}) {
  const filterKey = `calendar.types.${accountId ?? "guest"}`;
  const viewKey = `calendar.view.${accountId ?? "guest"}`;
  const t = useJobBoardText(),
    lang = useJobSearchLanguage();
  const [rows, setRows] = useState<Entry[]>([]),
    [status, setStatus] = useState("");
  const [month, setMonth] = useState(() => day(new Date()).slice(0, 7));
  const [monthly, toggle] = useState(false);
  const today = day(new Date());
  function changeView(value: boolean) {
    toggle(value);
    try { localStorage.setItem(viewKey,value?"month":"agenda"); } catch { /* Storage can be disabled. */ }
  }
  function shift(offset: number) {
    setMonth(new Date(Date.UTC(year,m-1+offset,1)).toISOString().slice(0,7));
  }
  const [year, m] = month.split("-").map(Number);
  const total = new Date(year, m, 0).getDate();
  async function load() {
    setStatus("Loading…");
    try {
      const data = await apiClient.get("/api/v1/jobseeker/calendar");
      setRows(data.data.data.items.sort((a: Entry, b: Entry) => a.start.localeCompare(b.start)));
      setStatus("");
    } catch {
      setStatus("Retry");
    }
  }
  const [kinds,setKinds]=useState(eventTypes);
  function choose(types:string[]) {
    setKinds(types);
    try {localStorage.setItem(filterKey, JSON.stringify(types));} catch { /* Use in-memory preferences. */ }
  }
  function restore() {
    try {
      const saved:unknown=JSON.parse(localStorage.getItem(filterKey) ?? "null");
      if(Array.isArray(saved) && saved.every(k=>eventTypes.includes(k))) {
        setKinds(eventTypes.filter(k=>saved.includes(k)));
      }
    } catch { /* Ignore unavailable or corrupt browser preferences. */ }
  }
  const selected=rows.filter(e=>kinds.includes(e.kind)&&(!monthly||dateKey(e).startsWith(month)));
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([calendarFile(selected.map((e) => ({ ...e, kind: t(e.kind) })))], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    link.download = "jobboard.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const entry = (e: Entry) => (
    <p className="my-1 rounded bg-emerald-50 p-2 [overflow-wrap:anywhere]" key={e.key}>
      <b>{t(e.kind)}</b> · {e.href?<Link className="underline" href={e.href}>{e.title}</Link>:e.title} ·{" "}
      {e.minutes ? new Date(e.start).toLocaleString(lang, { timeZone }) : e.start}
    </p>
  );
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) {
          restore();
          try { toggle(localStorage.getItem(viewKey)==="month"); } catch { /* Keep local state. */ }
          void load();
        }
      }}
    >
      <summary className="cursor-pointer font-semibold text-emerald-900">
        {t("My calendar")} · {t("Bangkok time")}
      </summary>
      {rows.length>0 && <fieldset className="my-3 flex flex-wrap gap-4"><legend className="sr-only">{t("Event types")}</legend>
      {accountId&&<PreferenceSync field="calendar" value={{monthly,kinds}} apply={v=>{changeView(v.monthly);choose(v.kinds);}}/>}
      {eventTypes.map(kind=><label key={kind}><input type="checkbox" checked={kinds.includes(kind)} onChange={e=>choose(e.target.checked?[...kinds,kind]:kinds.filter(k=>k!==kind))}/> {t(kind)} <span aria-hidden="true">({rows.filter(row=>row.kind===kind && (!monthly || dateKey(row).startsWith(month))).length})</span></label>)}
      <button type="button" className="underline" onClick={()=>choose(eventTypes)}>{t("Reset event filters")}</button>
      </fieldset>}
      <div className="my-3 flex flex-wrap gap-4">
        <button className="underline" onClick={() => changeView(!monthly)}>
          {t(monthly ? "Upcoming" : "Monthly")}
        </button>
        <button onClick={()=>{setMonth(today.slice(0,7)); changeView(true);}}>{t("Today")}</button>
        {monthly && <>
          <button onClick={()=>shift(-1)}>{t("Previous month")}</button>
          <input
            type="month"
            aria-label={t("Monthly")}
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
          <button onClick={()=>shift(1)}>{t("Next month")}</button>
        </>}
        <button
          className="font-semibold text-emerald-800"
          disabled={!selected.length || !!status}
          onClick={download}
        >
          {t("Download calendar")} (.ics)
        </button>
      </div>
      {status ? (
        <button onClick={() => void load()}>{t(status)}</button>
      ) : monthly ? (
        <div className="overflow-auto">
          <div className="grid min-w-[660px] grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => (
              <b key={i}>{new Date(2026, 0, 4 + i).toLocaleDateString(lang, { weekday: "short" })}</b>
            ))}
            {Array.from({ length: total }, (_, i) => (
              <div
                key={i}
                style={i ? {} : { gridColumnStart: new Date(year, m - 1, 1).getDay() + 1 }}
                aria-current={today===month+"-"+String(i+1).padStart(2,"0")?"date":undefined}
                className="min-h-16 border p-1 aria-[current=date]:bg-amber-100"
              >
                {i + 1}
                {selected.filter((e) => dateKey(e) === month + "-" + String(i + 1).padStart(2, "0")).map(entry)}
              </div>
            ))}
          </div>
        </div>
      ) : selected.length ? (
        selected.map(entry)
      ) : (
        t("No upcoming events")
      )}
    </details>
  );
}
