"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import {apiClient} from "@/infrastructure/http/apiClient";
import {DeferredTimes} from "@/features/notifications/presentation/DeferredTimes";
import { DeviceNotifications } from "@/features/notifications/presentation/components/DeviceNotifications";
import Link from "next/link";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useEffect, useRef, useState } from "react";
import {
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  notificationPreferences,
} from "@/features/notifications/composition/notificationDependencies";
import type { NotificationCollection } from "@/features/notifications/domain/entities/Notification";
import { useNotificationsStore } from "@/features/notifications/presentation/store/notificationsStore";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";
import type { components } from "@/infrastructure/http/generated/openapi";

const types = {
  new_application: "New applications",
  application_status_changed: "Application updates",
  application_withdrawn: "Withdrawn applications",
  application_message: "Application messages",
  interview_scheduled: "Interview invitations",
  interview_status_changed: "Interview updates",
  interview_reschedule_proposal: "Interview reschedule requests",
  interview_reminder: "Interview reminders",
  saved_deadline: "Saved job deadlines",
  followed_company_job: "New jobs at followed companies",
  employer_message: "Messages from employers",
  job_still_open: "Open job checks",
  job_offer: "Job offers",
  saved_job_search_digest: "Saved search digests",
};

type Preferences = components["schemas"]["NotificationPreferences"];
const preferenceRows = [
  { label: "Application messages", email: "emailApplicationMessages", inApp: "inAppApplicationMessages" },
  { label: "Application updates", email: "emailApplicationUpdates", inApp: "inAppApplicationUpdates" },
  { label: "Interviews", email: "emailInterviews", inApp: "inAppInterviews" },
  { label: "Job deadlines, followed companies, invitations, consent and follow-ups", email: "emailDeadlines", inApp: "inAppDeadlines" },
  { label: "Job offers", email: "emailOffers", inApp: "inAppOffers" },
] as const;
const control = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:opacity-60";

export default function NotificationHistoryPage() {
  const t = useJobBoardText();
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const [result, setResult] = useState<NotificationCollection | null>(null);
  const [reload, setReload] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesReload, setPreferencesReload] = useState(0);
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [marking, setMarking] = useState(false);
  const loadBadge = useNotificationsStore((state) => state.loadNotifications);

  useEffect(() => {
    let current = true;
    listNotifications.execute(page, 15, type).then((response) => {
      if (current) setResult(response);
    }).catch(() => {
      if (current) setHistoryError("Notification history could not be loaded.");
    });
    return () => { current = false; };
  }, [page, type, reload]);

  useEffect(() => {
    let current = true;
    notificationPreferences.get().then((response) => {
      if (current) setPreferences(response);
    }).catch(() => {
      if (current) setPreferencesError("Notification preferences could not be loaded.");
    });
    return () => { current = false; };
  }, [preferencesReload]);

  function loadPage(next: number) {
    setHistoryError("");
    setResult(null);
    if (next === page) setReload((value) => value + 1);
    setPage(next);
  }

  async function markRead(id?: string) {
    setMarking(true);
    setHistoryError("");
    try {
      if (id) await markNotificationAsRead.execute(id);
      else await markAllNotificationsAsRead.execute();
      setReload((value) => value + 1);
      void loadBadge(true);
    } catch {
      setHistoryError("The read status could not be updated.");
    } finally {
      setMarking(false);
    }
  }

  type History = operations["deferredHistory"]["responses"][200]["content"]["application/json"]["data"];
  const [history,setHistory]=useState<History>();
  const [criteria,setCriteria]=useState({channel:"",outcome:"",date:""});
  const [deferError,setDeferError]=useState(false);
  const requestId=useRef(0);
  async function loadHistory(page=1, filters=criteria){
    const id=++requestId.current;
    setCriteria(filters);
    setDeferError(false);
    setHistory(undefined);
    try {
      const params={page,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))};
      const r=await apiClient.get("/api/v1/notifications/deferred",{params});
      if(id===requestId.current)setHistory(r.data.data);
    } catch {if(id===requestId.current)setDeferError(true)}
  }
  async function savePreferences() {
    if (!preferences) return;
    setSaving(true);
    setPreferencesError("");
    setPreferencesSaved(false);
    try {
      setPreferences(await notificationPreferences.update(preferences));
      setPreferencesSaved(true);
    } catch {
      setPreferencesError("Notification preferences could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-5 py-8">
      <h1 className="text-2xl font-bold text-slate-950">{t("Notifications")}</h1>
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-bold">{t("Notification preferences")}</h2>
        {preferencesError && <p role="alert" className="text-sm text-rose-700">{t(preferencesError)}</p>}
        {preferences ? (
          <form onSubmit={(event) => { event.preventDefault(); void savePreferences(); }}>
            <fieldset disabled={saving} className="space-y-3">
              {preferenceRows.map(({ label, email, inApp }) => (
                <fieldset key={label} className="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-200 pb-3">
                  <legend className="mb-1 text-sm font-semibold">{t(label)}</legend>
                  {([{ field: email, name: "Email" }, { field: inApp, name: "In-app" }] as const).map(({ field, name }) => (
                    <label key={field} className="inline-flex min-h-11 items-center gap-2 text-sm">
                      <input type="checkbox" checked={preferences[field] ?? false} onChange={(event) => {
                        setPreferences({ ...preferences, [field]: event.target.checked });
                        setPreferencesSaved(false);
                      }} />
                      {t(name)}
                    </label>
                  ))}
                </fieldset>
              ))}
              <label className="grid max-w-sm gap-2 text-sm font-semibold">
                {t("Interview reminder time zone")}
                <select className={control} value={preferences.timezone ?? ""} onChange={(event) => {
                  setPreferences({ ...preferences, timezone: event.target.value || null });
                  setPreferencesSaved(false);
                }}>
                  <option value="">{t("Use the interview time zone")}</option>
                  {Array.from(new Set(["UTC", ...Intl.supportedValuesOf("timeZone"), ...(preferences.timezone ? [preferences.timezone] : [])])).map((zone) => (
                    <option key={zone} value={zone}>{zone}</option>
                  ))}
                </select>
              </label>
              <fieldset className="flex flex-wrap items-center gap-3 rounded border p-3">
              <legend>{t("Quiet hours")} · {preferences.timezone||"Asia/Bangkok"}</legend>
              {(["quietStart","quietEnd"] as const).map(key=><label key={key}>{t(key==="quietStart"?"From":"Until")}
                <input className={control} type="time" value={preferences[key]??""} required={!!(preferences.quietStart||preferences.quietEnd)}
                onChange={e=>{setPreferences({...preferences,[key]:e.target.value||null});setPreferencesSaved(false)}}/>
              </label>)}
              <label><input type="checkbox" checked={preferences.urgentOverride??true} onChange={e=>{setPreferences({...preferences,urgentOverride:e.target.checked});setPreferencesSaved(false)}}/> {t("Allow offers and deadlines immediately")}</label>
              <button type="button" className="underline" onClick={()=>{setPreferences({...preferences,quietStart:null,quietEnd:null});setPreferencesSaved(false)}}>{t("Disable quiet hours")}</button>
              </fieldset>
              <details onToggle={e=>{if(e.currentTarget.open)void loadHistory()}}>
              <summary className="cursor-pointer font-semibold">{t("Deferred notifications")}</summary>
              <div className="my-3 flex flex-wrap gap-3">
                {(["channel","outcome"] as const).map(key=><select key={key} aria-label={t(key==="channel"?"All channels":"All outcomes")} value={criteria[key]} onChange={e=>void loadHistory(1,{...criteria,[key]:e.target.value})}>
                  <option value="">{t(key==="channel"?"All channels":"All outcomes")}</option>
                  {(key==="channel"?["in_app","email"]:["pending","processed","suppressed","failed"]).map(v=><option key={v} value={v}>{t(v)}</option>)}
                </select>)}
                <label>{t("Scheduled date (Bangkok)")} <input type="date" value={criteria.date} onChange={e=>void loadHistory(1,{...criteria,date:e.target.value})}/></label>
              </div>
              <p className="my-2 text-sm">{t("Bangkok time. Filter by scheduled date, even when processing happens later. Processed does not confirm delivery.")}</p>
              {deferError?<button type="button" onClick={()=>void loadHistory()}>{t("Retry")}</button>:history && <>
                {!history.items.length && t("No deferrals")}
                {history.items.map(item=><p key={item.id}>{item.notice} · {t(item.channel)} · {t(({processed:"Processed",pending:"Scheduled",failed:"Processing failed",suppressed:"Skipped by current settings"})[item.outcome])}
                  <DeferredTimes item={item}/>
                  {item.outcome==="failed" && <> · {t("Automatic retries depend on remaining attempts. Refresh to check status.")}</>}
                </p>)}
                <div className="flex gap-3">
                  <button type="button" disabled={history.page<=1} onClick={()=>void loadHistory(history.page-1)}>{t("Previous")}</button>
                  <button type="button" onClick={()=>void loadHistory(history.page)}>{t("Refresh")} · {history.page}/{history.lastPage}</button>
                  <button type="button" disabled={history.page>=history.lastPage} onClick={()=>void loadHistory(history.page+1)}>{t("Next")}</button>
                </div>
              </>}
              </details>
              <button type="submit" className={control}>{saving ? t("Saving…") : t("Save preferences")}</button>
              {preferencesSaved && <p role="status" className="text-sm text-emerald-800">{t("Notification preferences saved.")}</p>}
            </fieldset>
          </form>
        ) : preferencesError ? (
          <button type="button" className={control} onClick={() => {
            setPreferencesError("");
            setPreferencesReload((value) => value + 1);
          }}>{t("Try again")}</button>
        ) : <LoadingSkeleton label={t("Loading notification preferences…")} shape="rows" />}
      </section>

      <DeviceNotifications />

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">{t("Notification history")}</h2>
          <button type="button" className={control} disabled={marking || !result?.unreadCount} onClick={() => void markRead()}>
            {t("Mark all as read")}
          </button>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {t("Notification type")}
          <select className={control} value={type} onChange={(event) => {
            setType(event.target.value);
            loadPage(1);
          }}>
            <option value="">{t("All types")}</option>
            {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        {historyError && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-rose-700">{t(historyError)}</p>
            <button type="button" className={control} onClick={() => loadPage(page)}>{t("Try again")}</button>
          </div>
        )}
        {!result && !historyError && <LoadingSkeleton label={t("Loading notifications…")} shape="rows" />}
        {result?.items.length === 0 && <p className="text-sm text-slate-600">{t("No notifications match this filter.")}</p>}
        <ul className="divide-y divide-slate-200">
          {result?.items.map((notice) => (
            <li key={notice.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{notice.title}</p>
                <time dateTime={notice.createdAt} className="text-xs text-slate-600">{new Date(notice.createdAt).toLocaleString()}</time>
              </div>
              <p className="text-sm text-slate-700">{notice.message}</p>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                {notice.url.startsWith("/") && !notice.url.startsWith("//") && (
                  <Link href={notice.url} className="font-semibold text-emerald-800 underline" onNavigate={(event) => {
                    if (notice.url.startsWith("/employer/") && selectRecruitingWorkspace(null)) {
                      event.preventDefault();
                      window.location.assign(notice.url);
                    }
                  }}>{t("View details")}</Link>
                )}
                {!notice.readAt && <button type="button" disabled={marking} className={control} onClick={() => void markRead(notice.id)}>{t("Mark read")}</button>}
              </div>
            </li>
          ))}
        </ul>
        {result && result.pagination.lastPage > 1 && (
          <nav aria-label={t("Notification pages")} className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={page <= 1} className={control} onClick={() => loadPage(page - 1)}>{t("Previous")}</button>
            <p className="text-sm">{t("Page")} {page} {t("of")} {result.pagination.lastPage}</p>
            <button type="button" disabled={page >= result.pagination.lastPage} className={control} onClick={() => loadPage(page + 1)}>{t("Next")}</button>
          </nav>
        )}
      </section>
    </main>
  );
}
