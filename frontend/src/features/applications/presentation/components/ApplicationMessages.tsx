"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useRef, useState } from "react";
import { applicationMessages } from "@/features/applications/infrastructure/http/LaravelApplicationMessageRepository";
import type { components } from "@/infrastructure/http/generated/openapi";
import { RecruitingMessageTemplates } from "./RecruitingMessageTemplates";
import { createBrowserUuid } from "@/infrastructure/http/createBrowserUuid";
import { PrivateFileScanStatus } from "./PrivateFileScanStatus";

type Schemas = components["schemas"];
type History = Schemas["ApplicationMessageHistoryEnvelope"]["data"];
const button = "rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60";

export function ApplicationMessages({ applicationId, employerRecipient }: { applicationId: number; employerRecipient?: string }) {
  const t = useJobBoardText();
  const [history, setHistory] = useState<History | null>(null);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [working, setWorking] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const previousAttempt = useRef<Schemas["ApplicationMessageInput"]>(null);
  const attachmentInput = useRef<HTMLInputElement>(null);
  const awaitingScan = history?.items.some(({ attachment }) => attachment?.scanStatus === "pending" || attachment?.scanStatus === "unavailable");

  useEffect(() => {
    let current = true;
    applicationMessages.list(applicationId, page).then((data) => {
      if (current) setHistory(data);
    }).catch(() => {
      if (current) setError("Messages could not be loaded.");
    });
    return () => { current = false; };
  }, [applicationId, page, reload]);

  useEffect(() => {
    if (!awaitingScan) return;
    const timer = window.setInterval(() => setReload((value) => value + 1), 10_000);
    return () => window.clearInterval(timer);
  }, [awaitingScan, applicationId, page]);

  function load(nextPage: number) {
    setError("");
    if (nextPage === page) setReload((value) => value + 1);
    else {
      setHistory(null);
      setPage(nextPage);
    }
  }

  async function send() {
    const text = body.trim();
    if (!text || working) return;
    const attempt = previousAttempt.current?.body === text ? previousAttempt.current : { clientKey: createBrowserUuid(), body: text };
    previousAttempt.current = attempt;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const attachment = attachmentInput.current?.files?.[0];
      if (attachment && attachment.size > 5 * 1024 * 1024) {
        setError("Choose a PDF no larger than 5 MB.");
        return;
      }
      if (attachment) await applicationMessages.send(applicationId, attempt, attachment);
      else await applicationMessages.send(applicationId, attempt);
      previousAttempt.current = null;
      if (attachmentInput.current) attachmentInput.current.value = "";
      setBody("");
      setNotice("Message sent.");
      load(1);
    } catch {
      setError("The message could not be sent. Try again.");
    } finally {
      setWorking(false);
    }
  }

  async function markRead(throughId: number) {
    setWorking(true);
    setError("");
    try {
      await applicationMessages.markRead(applicationId, throughId);
      load(1);
    } catch {
      setError("The conversation could not be marked as read.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <section id="application-messages" className="scroll-mt-16 space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t("Messages")} {history && history.unreadCount > 0 && <span className="text-sm text-emerald-800">· {history.unreadCount} {t("unread")}</span>}</h2>
        <button type="button" className={button} disabled={working} onClick={() => load(1)}>{t("Refresh messages")}</button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-800">{t(error)}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{t(notice)}</p>}
      {!history && !error && <LoadingSkeleton label={t("Loading messages…")} shape="rows" />}
      {history && history.items.length === 0 && <p className="text-sm text-slate-600">{t("No messages yet.")}</p>}
      {history && history.unreadCount > 0 && page === 1 && history.items[0] && (
        <button type="button" disabled={working} className={button} onClick={() => void markRead(history.items[0].id)}>{t("Mark conversation as read")}</button>
      )}
      <ul className="divide-y divide-slate-200">
        {history?.items.map((message) => (
          <li key={message.id} className="space-y-1 py-3 text-sm">
            <p className="font-semibold">{message.authorName} {message.unread && <span className="text-xs text-emerald-800">{t("· New")}</span>}</p>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.body}</p>
            {message.attachment && <div className="flex flex-wrap items-center gap-2">
              <span>{message.attachment.originalName}</span>
              <PrivateFileScanStatus status={message.attachment.scanStatus} />
              {message.attachment.scanStatus === "clean" && <button type="button" className={button}
                onClick={() => void applicationMessages.downloadAttachment(applicationId, message.id, message.attachment!.originalName)
                  .catch(() => setError("The attachment could not be downloaded."))}>{t("Download attachment")}</button>}
            </div>}
            <time dateTime={message.createdAt} className="text-xs text-slate-600">{new Date(message.createdAt).toLocaleString()}</time>
          </li>
        ))}
      </ul>
      {history && history.pagination.lastPage > 1 && (
        <nav aria-label={t("Message pages")} className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={working || page === 1} onClick={() => load(page - 1)}>{t("Newer messages")}</button>
          <button type="button" className={button} disabled={working || page >= history.pagination.lastPage} onClick={() => load(page + 1)}>{t("Older messages")}</button>
        </nav>
      )}
      <form onSubmit={(event) => { event.preventDefault(); void send(); }} className="space-y-2">
        {employerRecipient && <p className="text-sm text-slate-700">{t("Message to")} <strong>{employerRecipient}</strong></p>}
        <label className="grid gap-1 text-sm font-semibold">{t("Write a message")}
          <textarea required rows={3} maxLength={3000} value={body} disabled={working} onChange={(event) => setBody(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{t("Attach a PDF (up to 5 MB)")}
          <input type="file" accept=".pdf,application/pdf" ref={attachmentInput} disabled={working} onChange={() => { previousAttempt.current = null; }} />
        </label>
        <button type="submit" className={button} disabled={working || !body.trim()}>{t("Send message")}</button>
      </form>
      {employerRecipient && <RecruitingMessageTemplates body={body} onSelect={setBody} />}
    </section>
  );
}
