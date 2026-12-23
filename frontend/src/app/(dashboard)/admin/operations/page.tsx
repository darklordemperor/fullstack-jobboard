"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Operations = components["schemas"]["AdminOperations"];
type Run = components["schemas"]["ScheduledTaskRun"];

function overdue(start: string, command: string) {
  const minutes: Record<string, number> = { "jobs:saved-search-digests": 10, "files:scan-private": 10, "jobs:close-expired": 10, "applications:send-sla-reminders": 75, "jobs:deadline-reminders": 15, "accounts:purge-resumes": 15, "interviews:send-reminders": 10 };
  return Date.now() - Date.parse(start) > (minutes[command] ?? 1500) * 60000;
}

const taskDetails: Record<Operations["tasks"][number]["command"], { name: string; schedule: string; unit: string }> = {
  "jobs:saved-search-digests": { name: "Saved search digests", schedule: "Every minute", unit: "sent" },
  "jobs:close-expired": { name: "Close expired listings", schedule: "Every minute", unit: "closed" },
  "interviews:send-reminders": { name: "Interview reminders", schedule: "Every minute", unit: "appointments reminded" },
  "onboarding:send-reminders": { name: "Onboarding reminders", schedule: "Daily at 08:15 Bangkok time", unit: "sent" },
  "files:scan-private": { name: "Private file scans", schedule: "Every minute", unit: "processed" },
  "applications:send-sla-reminders": { name: "Recruiter reminders", schedule: "Hourly", unit: "sent" },
  "jobs:deadline-reminders": { name: "Deadline reminders", schedule: "Every five minutes", unit: "sent" },
  "accounts:purge-resumes": { name: "Closed-account resume purge", schedule: "Every five minutes", unit: "purged" },
};

const statusLabels: Record<Run["status"], string> = {
  started: "No completion recorded",
  succeeded: "Succeeded",
  failed: "Failed",
};

const timestampFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Bangkok",
});

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{timestampFormat.format(new Date(value))}</time>;
}

export default function OperationsPage() {
  const t = useJobBoardText();
  const [data, setData] = useState<Operations | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedRun, setSelectedRun] = useState<Run | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<components["schemas"]["AdminOperationsEnvelope"]>("/api/v1/admin/operations", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setData(response.data.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (error || !data?.tasks.some(({ runs }) => runs.some((run) => run.retryOfId !== null && run.status === "started"))) return;
    const timer = window.setTimeout(() => setRevision((value) => value + 1), 2500);
    return () => window.clearTimeout(timer);
  }, [data, error]);

  function refresh() {
    setBusy(true);
    setError(false);
    setRevision((value) => value + 1);
  }

  async function retryDigest() {
    if (!selectedRun) return;
    const id = selectedRun.id;
    setSelectedRun(null);
    setSubmitting(true);
    setRetryMessage(null);
    setRetryError(null);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      const { data: response } = await apiClient.post<components["schemas"]["AdminDigestRetryEnvelope"]>(`/api/v1/admin/operations/digest-runs/${id}/retry`);
      setRetryMessage(`Retry #${response.data.runId} requested. Track its progress in the digest run history.`);
    } catch (reason) {
      const message = isAxiosError<components["schemas"]["ErrorEnvelope"]>(reason) ? reason.response?.data.message : null;
      setRetryError(message ?? "The digest retry could not be requested. Try again.");
    } finally {
      setSubmitting(false);
      refresh();
    }
  }

  async function retryMaintenance(id: number) {
    setSubmitting(true);
    setRetryMessage(null);
    setRetryError(null);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`/api/v1/admin/operations/maintenance/${id}/retry`);
      setRetryMessage(t("Maintenance retry finished."));
    } catch {
      setRetryError(t("The maintenance retry could not be completed."));
    } finally {
      setSubmitting(false);
      refresh();
    }
  }

  async function retryScan(id: string) {
    setSubmitting(true);
    setRetryMessage(null);
    setRetryError(null);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`/api/v1/admin/operations/file-scans/${id}/retry`);
      setRetryMessage(t("File scan queued."));
    } catch {
      setRetryError(t("The file scan could not be queued."));
    } finally {
      setSubmitting(false);
      refresh();
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{t("Operations")}</h1>
            <p className="mt-2 text-slate-700">{t("Scheduler activity and failed queue jobs. Times are shown in Bangkok time.")}</p>
            <Link href="/admin/operations/resume-retention" className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline">{t("Review resume retention")}</Link>
          </div>
          <button type="button" disabled={busy} onClick={refresh} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60">
            {t("Refresh status")}
          </button>
        </header>
        {busy && !data ? <LoadingSkeleton label={t("Loading operations status…")} shape="cards" /> : null}
        {busy && data ? <p role="status" className="text-sm text-slate-600">{t("Loading operations status…")}</p> : null}
        {error ? <p role="alert" className="rounded-md bg-rose-50 p-3 text-rose-900">{t("Operations status could not be refreshed. Use Refresh status to try again.")}</p> : null}
        {retryMessage ? <p role="status" className="rounded-md bg-emerald-50 p-3 text-emerald-900">{retryMessage}</p> : null}
        {retryError ? <p role="alert" className="rounded-md bg-rose-50 p-3 text-rose-900">{retryError}</p> : null}
        {data ? (
          <>
            <section aria-labelledby="scheduler-heading" className="space-y-3">
              <h2 id="scheduler-heading" className="text-xl font-bold">{t("Scheduler")}</h2>
              <div className="grid gap-4 lg:grid-cols-3">
                {data.tasks.map(({ command, runs }) => {
                  const task = taskDetails[command];
                  return (
                    <article key={command} className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-bold">{t(task.name)}</h3>
                      <p className="mt-1 text-sm text-slate-600">{t(task.schedule)}</p>
                      {runs[0] && overdue(runs[0].startedAt, command) && <p className="font-bold text-amber-800">{t("Execution overdue")}</p>}
                      {runs.length === 0 ? <p className="mt-4 text-sm text-slate-600">{t("No runs recorded.")}</p> : (
                        <ol aria-label={`${task.name} run history`} className="mt-3 divide-y divide-slate-100">
                          {runs.map((run, index) => (
                            <li key={run.id} className="space-y-1 py-3 text-sm">
                              <p className={run.status === "failed" ? "font-bold text-rose-800" : "font-bold text-slate-900"}>
                                {index === 0 ? "Latest run · " : ""}{run.retryOfId !== null && run.status === "started" ? t("Retry queued or running") : statusLabels[run.status]}
                              </p>
                              {run.retryOfId !== null ? <p>{t("Retry #")}{run.id} {t("for run #")}{run.retryOfId} {t("· Requested by")} <strong>{run.requestedBy?.name}</strong></p> : null}
                              <p>{t("Started")} <Timestamp value={run.startedAt} /></p>
                              {run.completedAt ? <p>{t("Finished")} <Timestamp value={run.completedAt} /></p> : null}
                              {run.processed !== null && run.failed !== null ? <p>{run.processed} {task.unit} · {run.failed} {t("failed")}{run.skipped ? ` · ${run.skipped} skipped` : ""}</p> : null}
                              {run.retryRunId !== null ? <p className="text-slate-600">{t("Retried in #")}{run.retryRunId}</p> : null}
                              {run.canRetry ? (
                                <button type="button" disabled={busy || submitting} onClick={() => setSelectedRun(run)} className="min-h-10 rounded-md border border-slate-300 px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60">
                                  {t("Retry failed digests")}
                                </button>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
            {data.fileScans && (
              <section aria-labelledby="file-scans-heading" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <h2 id="file-scans-heading" className="text-xl font-bold">{t("Private file scanning")}</h2>
                <dl className="grid gap-1 text-sm sm:grid-cols-[auto_1fr]">
                  <dt>{t("Files waiting")}</dt><dd>{data.fileScans.waiting}</dd>
                  <dt>{t("Oldest wait in minutes")}</dt><dd>{data.fileScans.oldestWaitingMinutes ?? "—"}</dd>
                  <dt>{t("Last successful scan")}</dt><dd>{data.fileScans.lastSuccessfulScanAt ? <Timestamp value={data.fileScans.lastSuccessfulScanAt} /> : "—"}</dd>
                </dl>
                <ul className="divide-y divide-slate-100">
                  {data.fileScans.retryable.map((id) => (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                      <code className="break-all text-xs">{id}</code>
                      <button type="button" disabled={busy || submitting} onClick={() => void retryScan(id)} className="rounded-md border px-3 py-2 disabled:opacity-50">{t("Retry file scan")}</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.maintenance && (
              <section aria-labelledby="maintenance-heading" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <h2 id="maintenance-heading" className="text-xl font-bold">{t("Pending maintenance")}</h2>
                <p>{t("Onboarding reminders")} <strong>{data.maintenance.pendingReminders}</strong></p>
                <p>{t("Closed-account resume purge")} <strong>{data.maintenance.pendingPurges}</strong></p>
                <ul className="divide-y divide-slate-100">
                  {data.maintenance.failures.map((failure) => (
                    <li key={failure.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                      <span>{t(taskDetails[failure.command].name)} #{failure.itemId} · <Timestamp value={failure.failedAt} /></span>
                      <button type="button" disabled={busy || submitting} onClick={() => retryMaintenance(failure.id)} className="rounded-md border px-3 py-2 disabled:opacity-50">{t("Retry this item")}</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section aria-labelledby="queue-heading" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
              <h2 id="queue-heading" className="text-xl font-bold">{t("Failed queue jobs")}</h2>
              {data.failedQueue === null ? <p>{t("Failed-job storage is unavailable for this queue configuration.")}</p> : (
                <>
                  <p className="text-sm text-slate-700">{data.failedQueue.total} {t("failed jobs recorded.")}</p>
                  {data.failedQueue.items.length > 0 ? (
                    <ul className="divide-y divide-slate-100">
                      {data.failedQueue.items.map((job) => (
                        <li key={job.uuid} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                          <div>
                            <p className="font-bold">{job.connection} / {job.queue}</p>
                            <code className="break-all text-xs text-slate-700">{job.uuid}</code>
                          </div>
                          <Timestamp value={job.failedAt} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </>
              )}
            </section>
          </>
        ) : null}
      </div>
      <ConfirmActionDialog
        isOpen={selectedRun !== null}
        title={t("Retry failed digests?")}
        description={`Only failed saved-search deliveries from run #${selectedRun?.id} will be checked again.`}
        confirmLabel={t("Retry failed digests")}
        tone="primary"
        onConfirm={retryDigest}
        onCancel={() => setSelectedRun(null)}
      />
    </main>
  );
}
