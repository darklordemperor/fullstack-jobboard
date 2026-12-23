"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import axios from "axios";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { recruiterNotes } from "@/features/applications/composition/applicationDependencies";
import type { RecruiterNotePage } from "@/features/applications/domain/entities/RecruiterNote";
import { createBrowserUuid } from "@/infrastructure/http/createBrowserUuid";

const timestampFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const textButton = "text-sm font-bold text-emerald-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2";

export function RecruiterNotes({ applicationId }: { applicationId: number }) {
  const t = useJobBoardText();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<RecruiterNotePage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const previousSubmission = useRef<{ clientKey: string; body: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    recruiterNotes.list(applicationId, page, controller.signal).then((response) => {
      if (!controller.signal.aborted) setResult(response);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, [applicationId, attempt, page]);

  function openPage(next: number) {
    setResult(null);
    setLoadFailed(false);
    setPage(next);
    setAttempt((value) => value + 1);
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    setSaved(false);
    if (!body) {
      setError("Enter a note before saving.");
      return;
    }

    // Reuse the key when the same text is retried, so a lost response cannot save it twice.
    const submission = previousSubmission.current?.body === body ? previousSubmission.current : { clientKey: createBrowserUuid(), body };
    previousSubmission.current = submission;
    setError(null);
    setSaving(true);
    try {
      await recruiterNotes.add(applicationId, submission);
      previousSubmission.current = null;
      form.reset();
      setSaved(true);
      openPage(1);
    } catch (reason) {
      const response = axios.isAxiosError<{ message?: string }>(reason) ? reason.response?.data : undefined;
      setError(response?.message ?? "The note could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="recruiter-notes-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 id="recruiter-notes-heading" className="text-lg font-bold">{t("Recruiter notes")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("Visible to this workspace’s team members with application access.")}</p>
      </div>
      <form onSubmit={addNote} className="space-y-2">
        <label className="block text-sm font-semibold">
          {t("New note")}
          <textarea name="body" required rows={3} maxLength={2000} className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" />
        </label>
        {error ? <p role="alert" className="text-sm font-semibold text-rose-800">{error}</p> : null}
        {saved ? <p role="status" className="text-sm font-semibold text-emerald-800">{t("Note added.")}</p> : null}
        <button type="submit" disabled={saving} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
          {saving ? t("Adding note…") : t("Add note")}
        </button>
      </form>
      {result === null && !loadFailed ? <LoadingSkeleton label={t("Loading recruiter notes…")} shape="rows" count={2} /> : null}
      {loadFailed ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-rose-800">{t("Recruiter notes could not be loaded.")}</p>
          <button type="button" onClick={() => openPage(page)} className={textButton}>{t("Try again")}</button>
        </div>
      ) : null}
      {result && result.items.length === 0 ? <p className="text-sm text-slate-600">{t("No notes yet.")}</p> : null}
      {result && result.items.length > 0 ? (
        <ol className="divide-y divide-slate-200 border-t border-slate-200">
          {result.items.map((note) => (
            <li key={note.id} className="space-y-1 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
                <strong className="[overflow-wrap:anywhere]">{note.authorName}</strong>
                <time dateTime={note.createdAt} className="text-xs text-slate-600">{timestampFormat.format(new Date(note.createdAt))}</time>
              </div>
              <p className="whitespace-pre-wrap text-sm text-slate-700 [overflow-wrap:anywhere]">{note.body}</p>
            </li>
          ))}
        </ol>
      ) : null}
      {result && result.pagination.lastPage > 1 ? (
        <nav aria-label={t("Recruiter note pages")} className="flex flex-wrap items-center gap-3 text-sm">
          {page > 1 ? <button type="button" className={textButton} onClick={() => openPage(page - 1)}>{t("Previous notes")}</button> : null}
          <span>{t("Page")} {page} {t("of")} {result.pagination.lastPage}</span>
          {page < result.pagination.lastPage ? <button type="button" className={textButton} onClick={() => openPage(page + 1)}>{t("Next notes")}</button> : null}
        </nav>
      ) : null}
    </section>
  );
}
