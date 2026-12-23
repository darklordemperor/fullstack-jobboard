"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState, type FormEvent } from "react";
import { applicationMessages } from "@/features/applications/infrastructure/http/LaravelApplicationMessageRepository";
import { createBrowserUuid } from "@/infrastructure/http/createBrowserUuid";

export function InterviewAvailabilityMessage({ applicationId }: { applicationId: number }) {
  const t = useJobBoardText();
  const [draft, setDraft] = useState<{ body: string; clientKey: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const dates = [fields.get("first"), fields.get("second")].filter(Boolean).map((value) => new Date(String(value)));
    if (!dates.length || dates.some((date) => !Number.isFinite(date.valueOf()) || date <= new Date())) {
      setError("Choose at least one future time.");
      return;
    }
    const times = Array.from(new Set(dates.map((date) => `${date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" })} (${date.toISOString()})`)));
    setDraft({ body: `I cannot attend any of the offered interview times. Could we meet at one of these times?\n${times.map((time) => `• ${time}`).join("\n")}`, clientKey: createBrowserUuid() });
    setError("");
    setStatus("");
  }

  async function send() {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      await applicationMessages.send(applicationId, draft);
      setDraft(null);
      setStatus("Your available times were sent to the recruiting team.");
    } catch {
      setError("Your available times could not be sent. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="space-y-3 rounded-md border border-slate-200 p-3">
      <summary className="cursor-pointer font-semibold">{t("I can’t attend any offered time")}</summary>
      <form onSubmit={prepare} className="grid gap-2">
        <p className="text-sm text-slate-600">{t("Enter available times using your device’s time zone.")}</p>
        <label className="grid gap-1 text-sm">{t("First available time")} <input required type="datetime-local" name="first" disabled={busy} /></label>
        <label className="grid gap-1 text-sm">{t("Second available time (optional)")} <input type="datetime-local" name="second" disabled={busy} /></label>
        <button type="submit" disabled={busy} className="justify-self-start font-semibold underline">{t("Review proposed times")}</button>
      </form>
      {draft && <div className="space-y-2">
        <p className="whitespace-pre-wrap text-sm">{draft.body}</p>
        <button type="button" disabled={busy} onClick={() => void send()} className="font-semibold underline">{t("Send to recruiting team")}</button>
      </div>}
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {status && <p role="status" className="text-sm text-emerald-800">{status}</p>}
    </details>
  );
}
