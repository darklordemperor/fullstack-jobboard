"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import { InterviewScorecard } from "./InterviewScorecard";
import { interviewFeedback } from "@/features/interviews/infrastructure/http/LaravelInterviewFeedbackRepository";
import type { components } from "@/infrastructure/http/generated/openapi";

type History = components["schemas"]["InterviewFeedbackHistoryEnvelope"]["data"];
const button = "rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60";

export function InterviewFeedbackPanel({ interviewId }: { interviewId: number }) {
  const t = useJobBoardText();
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [score, setScore] = useState("");
  const [body, setBody] = useState("");

  async function load(page: number, initialize = false) {
    setLoading(true);
    setError("");
    try {
      const data = await interviewFeedback.list(interviewId, page);
      setHistory(data);
      if (initialize) {
        setScore(data.myLatest?.score.toString() ?? "");
        setBody(data.myLatest?.body ?? "");
      }
    } catch {
      setError("Feedback history could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await interviewFeedback.save(interviewId, { score: Number(score), body: body.trim() });
      setNotice("Interview feedback saved.");
      await load(1, true);
    } catch {
      setError("Feedback could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="mt-5 rounded-lg border border-slate-200 p-4" onToggle={(event) => {
      if (event.currentTarget.open && !history && !loading) void load(1, true);
    }}>
      <summary className="cursor-pointer font-semibold text-emerald-800">{t("Private interview feedback")}</summary>
      <div className="mt-3 space-y-4">
        {loading && !history && <LoadingSkeleton label={t("Loading feedback…")} shape="rows" count={2} />}
        {loading && history && <p role="status" className="text-sm">{t("Loading feedback…")}</p>}
        {notice && <p role="status" className="text-sm text-emerald-800">{t(notice)}</p>}
        {error && <p role="alert" className="text-sm text-rose-800">{t(error)}</p>}
        {!history && error && <button type="button" className={button} onClick={() => void load(1, true)}>{t("Try again")}</button>}
        {history && <>
          <InterviewScorecard interviewId={interviewId} />
          <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <fieldset disabled={saving} className="grid gap-3">
              <label className="grid gap-1 text-sm font-semibold">{t("Score")}
                <select required className={button} value={score} onChange={(event) => setScore(event.target.value)}>
                  <option value="">{t("Select a score")}</option>
                  {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">{t("Feedback")}
                <textarea required maxLength={3000} rows={3} value={body} onChange={(event) => setBody(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2" />
              </label>
              <button type="submit" disabled={!score || !body.trim()} className={`${button} justify-self-start`}>
                {saving ? t("Saving…") : history.myLatest ? t("Save revision") : t("Save feedback")}
              </button>
            </fieldset>
          </form>
          <section className="space-y-2">
            <h3 className="font-semibold">{t("Feedback history")}</h3>
            {history.items.length === 0 && <p className="text-sm text-slate-600">{t("No feedback yet.")}</p>}
            <ul className="divide-y divide-slate-200">
              {history.items.map((entry) => <li key={entry.id} className="space-y-1 py-2 text-sm">
                <p className="font-semibold">{entry.authorName} · {entry.score}/5</p>
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.body}</p>
                <time dateTime={entry.createdAt} className="text-xs text-slate-600">{new Date(entry.createdAt).toLocaleString()}</time>
              </li>)}
            </ul>
            {history.pagination.lastPage > 1 && (
              <nav aria-label={t("Feedback history pages")} className="flex gap-2">
                <button type="button" className={button} disabled={loading || saving || history.pagination.currentPage <= 1} onClick={() => void load(history.pagination.currentPage - 1)}>{t("Previous")}</button>
                <button type="button" className={button} disabled={loading || saving || history.pagination.currentPage >= history.pagination.lastPage} onClick={() => void load(history.pagination.currentPage + 1)}>{t("Next")}</button>
              </nav>
            )}
          </section>
        </>}
      </div>
    </details>
  );
}
