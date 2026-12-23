"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

import { useEffect, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Envelope = operations["listRecruitingActivity"]["responses"][200]["content"]["application/json"];
const control = "rounded-md border border-slate-300 px-2 py-1.5 text-sm font-semibold disabled:opacity-60";

export function RecruitingActivity({ labels }: { labels: Record<string, string> }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const dateFormat = new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
  const [filters, setFilters] = useState<{ type?: string; from?: string; to?: string; page: number }>({ page: 1 });
  const [activity, setActivity] = useState<Envelope["data"] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<Envelope>("/api/v1/employer/team/activity", { params: filters, signal: abort.signal }).then(({ data }) => {
      if (!abort.signal.aborted) setActivity(data.data);
    }).catch(() => {
      if (!abort.signal.aborted) setError(true);
    });
    return () => abort.abort();
  }, [filters]);

  function fetchPage(next: typeof filters) {
    setError(false);
    setActivity(null);
    setFilters(next);
  }

  return (
    <section aria-labelledby="team-activity" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 id="team-activity" className="text-lg font-bold">{t("Recent activity in my workspace")}</h2>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const type = String(fields.get("type") ?? "") || undefined;
        const from = String(fields.get("from") ?? "") || undefined;
        const to = String(fields.get("to") ?? "") || undefined;
        fetchPage({ type, from, to, page: 1 });
      }}>
        <label className="grid gap-1 text-sm">{t("Activity type")} <select name="type" className={control}>
          <option value="">{t("All activity")}</option><option value="listings">{t("Listings")}</option><option value="applications">{t("Applications")}</option><option value="team">{t("Team")}</option>
        </select></label>
        <label className="grid gap-1 text-sm">{t("From")} <input name="from" type="date" className={control} /></label>
        <label className="grid gap-1 text-sm">{t("To")} <input name="to" type="date" className={control} /></label>
        <button type="submit" className={control}>{t("Filter activity")}</button>
      </form>
      {error && <p role="alert" className="text-sm text-rose-800">{t("Activity could not be loaded. Check the dates and try again.")}</p>}
      {!activity && !error && <LoadingSkeleton label={t("Loading activity…")} shape="rows" />}
      {activity?.items.length === 0 && <p className="text-sm text-slate-600">{t("No activity recorded yet for these filters.")}</p>}
      <ul className="divide-y divide-slate-100">
        {activity?.items.map((entry) => (
          <li key={entry.id} className="py-3 text-sm">
            <p><strong>{entry.actorName}</strong> · {t(labels[entry.action] ?? "Workspace activity")}{entry.subjectId ? ` · #${entry.subjectId}` : ""}</p>
            <time dateTime={entry.createdAt} className="text-slate-600">{dateFormat.format(new Date(entry.createdAt))}</time>
          </li>
        ))}
      </ul>
      {activity && activity.lastPage > 1 && <nav aria-label={t("Activity pages")} className="flex gap-2">
        <button type="button" className={control} disabled={activity.page <= 1} onClick={() => fetchPage({ ...filters, page: activity.page - 1 })}>{t("Previous")}</button>
        <button type="button" className={control} disabled={activity.page >= activity.lastPage} onClick={() => fetchPage({ ...filters, page: activity.page + 1 })}>{t("Next")}</button>
      </nav>}
    </section>
  );
}
