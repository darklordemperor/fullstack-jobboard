"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { ModerationTriageHistory } from "@/features/admin/presentation/components/ModerationTriageHistory";

const endpoint = "/api/v1/admin/moderation-triage";
const priorities = ["low", "normal", "high", "urgent"] as const;
type Item = {
  kind: "report" | "appeal"; id: number; reportId: number; title: string;
  priority: typeof priorities[number]; reviewerId: number | null; dueOn: string | null;
};
type Queue = { items: Item[]; reviewers: { id: number; name: string }[]; lastPage: number };
const field = "rounded-md border border-slate-300 bg-white p-2";

export default function ModerationTriagePage() {
  const t = useJobBoardText();
  const [queue, setQueue] = useState<Queue>();
  const [filters, setFilters] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<{ data: Queue }>(`${endpoint}?page=${page}&${filters}`, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setQueue(data.data);
    }).catch(() => {
      if (!controller.signal.aborted) setFeedback({ error: true, text: "The moderation queue could not be loaded." });
    });
    return () => controller.abort();
  }, [filters, page, revision]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value) query.set(name, value);
    }
    setPage(1);
    setFilters(query.toString());
    setRevision((value) => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>, item: Item) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const key = `${item.kind}/${item.id}`;
    setSaving(key);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put(`${endpoint}/${key}`, {
        reviewerId: Number(form.get("reviewerId")) || null,
        priority: form.get("priority"), dueOn: form.get("dueOn") || null,
      });
      setFeedback({ error: false, text: "Moderation assignment saved." });
      setRevision((value) => value + 1);
    } catch {
      setFeedback({ error: true, text: "The moderation assignment could not be saved." });
    } finally {
      setSaving(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <h1 className="text-2xl font-bold">{t("Moderation queue")}</h1>
      <nav className="flex gap-4 text-emerald-800 underline">
        <Link href="/admin/listing-reports">{t("Listing reports")}</Link>
        <Link href="/admin/moderation-appeals">{t("Moderation appeals")}</Link>
      </nav>
      <form onSubmit={filter} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">{t("Case type")}<select name="kind" className={field}><option value="">{t("All")}</option><option value="report">{t("Report")}</option><option value="appeal">{t("Appeal")}</option></select></label>
        <label className="grid gap-1">{t("Priority")}<select name="priority" className={field}><option value="">{t("All")}</option>{priorities.map((priority) => <option key={priority} value={priority}>{t(priority)}</option>)}</select></label>
        <label className="grid gap-1">{t("Assignment")}<select name="assignment" className={field}><option value="">{t("All")}</option><option value="mine">{t("Assigned to me")}</option><option value="unassigned">{t("Unassigned")}</option></select></label>
        <label className="flex items-center gap-2 px-2 py-2"><input type="checkbox" name="overdue" value="1" />{t("Overdue")}</label>
        <button type="submit" className={field}>{t("Apply filters")}</button>
      </form>
      {feedback && <p role={feedback.error ? "alert" : "status"}>{t(feedback.text)}</p>}
      {!queue && !feedback && <LoadingSkeleton label={t("Loading…")} shape="rows" />}
      {queue && queue.items.length === 0 && <p>{t("No cases match these filters.")}</p>}
      <ul className="space-y-3">{queue?.items.map((item) => {
        const key = `${item.kind}/${item.id}`;
        return <li key={key} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
          <Link href={item.kind === "report" ? `/admin/listing-reports/${item.reportId}` : "/admin/moderation-appeals"} className="font-semibold text-emerald-800 underline">
            {t(item.kind === "report" ? "Report" : "Appeal")} #{item.id} · {item.title}
          </Link>
          <form key={`${item.reviewerId}/${item.priority}/${item.dueOn}`} onSubmit={(event) => void save(event, item)} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1">{t("Reviewer")}<select name="reviewerId" defaultValue={item.reviewerId ?? ""} className={field}><option value="">{t("Unassigned")}</option>{queue.reviewers.map((reviewer) => <option key={reviewer.id} value={reviewer.id}>{reviewer.name}</option>)}</select></label>
            <label className="grid gap-1">{t("Priority")}<select name="priority" defaultValue={item.priority} className={field}>{priorities.map((priority) => <option key={priority} value={priority}>{t(priority)}</option>)}</select></label>
            <label className="grid gap-1">{t("Due date")}<input name="dueOn" type="date" defaultValue={item.dueOn ?? ""} className={field} /></label>
            <button type="submit" disabled={saving !== null} className="rounded-md bg-emerald-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{t("Save assignment")}</button>
          </form>
          <ModerationTriageHistory endpoint={`${endpoint}/${key}/history`} revision={revision} />
        </li>;
      })}</ul>
      {queue && queue.lastPage > 1 && <nav className="flex items-center gap-3">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={field}>{t("Previous")}</button>
        <span>{page} / {queue.lastPage}</span>
        <button type="button" disabled={page >= queue.lastPage} onClick={() => setPage(page + 1)} className={field}>{t("Next")}</button>
      </nav>}
    </main>
  );
}
