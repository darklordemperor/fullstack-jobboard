"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useEffect, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

type History = components["schemas"]["ModerationTriageHistory"];

export function ModerationTriageHistory({ endpoint, revision }: { endpoint: string; revision: number }) {
  const t = useJobBoardText();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<History>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    apiClient.get<{ data: History }>(endpoint, { params: { page }, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setHistory(data.data);
        setError(false);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [endpoint, open, page, revision]);

  function changePage(next: number) {
    setHistory(undefined);
    setPage(next);
  }

  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-semibold text-emerald-800">{t("Assignment history")}</summary>
    {open && (error ? <p role="alert">{t("Assignment history could not be loaded.")}</p> : !history ? <LoadingSkeleton label={t("Loading…")} shape="rows" count={2} /> : <>
      {history.items.length === 0 && <p>{t("No assignment changes yet.")}</p>}
      <ol className="divide-y text-sm">{history.items.map(({ id, actorName, changedAt, previous, next }) => (
        <li key={id} className="py-2">
          <strong>{actorName}</strong> · <time dateTime={changedAt}>{new Date(changedAt).toLocaleString()}</time>
          <dl className="mt-1 grid gap-1 sm:grid-cols-[auto_1fr]">
            <dt>{t("Reviewer")}</dt><dd>{previous.reviewer_name ?? t("Unassigned")} → {next.reviewer_name ?? t("Unassigned")}</dd>
            <dt>{t("Priority")}</dt><dd>{t(previous.priority)} → {t(next.priority)}</dd>
            <dt>{t("Due date")}</dt><dd>{previous.due_on ?? "—"} → {next.due_on ?? "—"}</dd>
          </dl>
        </li>
      ))}</ol>
      {history.lastPage > 1 && <nav aria-label={t("Assignment history pages")} className="flex gap-3">
        <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)}>{t("Previous")}</button>
        <span>{page} / {history.lastPage}</span>
        <button type="button" disabled={page >= history.lastPage} onClick={() => changePage(page + 1)}>{t("Next")}</button>
      </nav>}
    </>)}
  </details>;
}
