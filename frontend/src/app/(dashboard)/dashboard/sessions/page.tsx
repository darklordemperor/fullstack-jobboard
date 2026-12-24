"use client";

import { useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

const endpoint = "/api/v1/auth/sessions";
type Sessions = operations["listSessions"]["responses"][200]["content"]["application/json"]["data"]["items"];

export default function SessionsPage() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [sessions, setSessions] = useState<Sessions | null>(null);
  const [reload, setReload] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"" | "done" | "failed">("");

  useEffect(() => {
    let active = true;
    apiClient.get<{ data: { items: Sessions } }>(endpoint)
      .then(({ data }) => { if (active) { setSessions(data.data.items); setLoadError(false); } })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [reload]);

  async function signOut(path: string) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.delete(path);
      setMessage("done");
    } catch {
      setMessage("failed");
    } finally {
      setBusy(false);
      setReload((value) => value + 1);
    }
  }

  const time = new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
  const others = sessions?.filter((session) => !session.current) ?? [];

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8 text-slate-950 sm:px-8">
      <h1 className="text-2xl font-bold">{t("Where you're signed in")}</h1>
      <p className="mt-2 text-sm text-slate-700">
        {t("These devices are signed in to your account. Sign out any you do not recognise, then change your password.")}
      </p>
      <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">{message === "done" && t("Signed out.")}</p>
      {message === "failed" && <p role="alert" className="mt-3 text-sm text-rose-800">{t("That device could not be signed out. Try again.")}</p>}

      {loadError ? (
        <div className="mt-6 text-sm">
          <p role="alert">{t("Your devices could not be loaded.")}</p>
          <button type="button" className="mt-2 font-bold text-emerald-700" onClick={() => setReload((value) => value + 1)}>{t("Try again")}</button>
        </div>
      ) : sessions === null ? (
        <LoadingSkeleton label={t("Loading your devices…")} shape="rows" count={2} className="mt-6" />
      ) : (
        <>
          <ul className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {sessions.map((session) => {
              const name = `${session.browser ?? t("Unknown browser")} · ${session.system ?? t("Unknown device")}`;
              return (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold">
                      {name}
                      {session.current && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">{t("This device")}</span>}
                    </p>
                    <p className="mt-1 text-slate-600">
                      {t("Last active")} <time dateTime={session.lastActiveAt}>{time.format(new Date(session.lastActiveAt))}</time>
                    </p>
                    {session.ipAddress && <p className="text-slate-600 [overflow-wrap:anywhere]">{t("Address")} {session.ipAddress}</p>}
                  </div>
                  {!session.current && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${t("Sign out this device")}: ${name}`}
                      onClick={() => void signOut(`${endpoint}/${session.id}`)}
                      className="rounded-md border border-rose-200 px-3 py-2 font-bold text-rose-700 disabled:opacity-50"
                    >
                      {t("Sign out this device")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {others.length > 0 ? (
            <button type="button" disabled={busy} onClick={() => void signOut(endpoint)} className="mt-4 rounded-md bg-rose-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-50">
              {t("Sign out everywhere else")}
            </button>
          ) : (
            <p className="mt-4 text-sm text-slate-700">{t("You are not signed in anywhere else.")}</p>
          )}
        </>
      )}
    </main>
  );
}
