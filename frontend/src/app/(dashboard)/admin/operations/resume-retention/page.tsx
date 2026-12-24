"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";

type Envelope = operations["previewResumeRetention"]["responses"][200]["content"]["application/json"];
const endpoint = "/api/v1/admin/resume-retention";

export default function ResumeRetentionPage() {
  const t = useJobBoardText();
  const [data, setData] = useState<Envelope["data"] | null>(null);
  const [confirmedId, setConfirmedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<Envelope>(endpoint, { signal: abort.signal }).then(({ data }) => setData(data.data)).catch(() => {
      if (!abort.signal.aborted) setError("Resume retention could not be loaded.");
    });
    return () => abort.abort();
  }, [refresh]);

  async function remove() {
    if (confirmedId === null) return;
    const application = confirmedId;
    setConfirmedId(null);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`${endpoint}/${application}`, { confirmed: true });
      setData(null);
      setNotice(`Resume for application #${application} removed.`);
      setRefresh((value) => value + 1);
    } catch {
      setError("The resume could not be removed. The attachment may still be in use or outside the policy.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <Link href="/admin/operations" className="text-sm font-semibold text-emerald-800 underline">{t("Back to operations")}</Link>
      <h1 className="text-2xl font-bold">{t("Resume retention")}</h1>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {!data && !error && <LoadingSkeleton label={t("Loading retention preview…")} shape="rows" />}
      {data && <>
        <p className="text-sm">{t("Review submitted resumes for applications closed more than")} {data.days} {t("days ago. Cutoff")} <time dateTime={data.cutoff}>{new Date(data.cutoff).toLocaleString()}</time>.</p>
        <section aria-labelledby="eligible-resumes" className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 id="eligible-resumes" className="font-bold">{t("Eligible attachments")}</h2>
          {data.items.length === 0 && <p className="text-sm">{t("No eligible attachments.")}</p>}
          <ul className="divide-y divide-slate-200">
            {data.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>{t("Application #")}{item.id} {t("· Listing #")}{item.listingId} · {item.status} · <time dateTime={item.closedAt}>{new Date(item.closedAt).toLocaleDateString()}</time></span>
              <button disabled={busy} onClick={() => setConfirmedId(item.id)} className="min-h-10 rounded-md border border-slate-300 px-3 font-semibold text-rose-800">{t("Remove resume")} <span className="sr-only">{t("for application #")}{item.id}</span></button>
            </li>)}
          </ul>
        </section>
        <section aria-label={t("Recent resume removals")} className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="font-bold">{t("Recent resume removals")}</h2>
          <ul>{data.history.map((item) => <li className="py-2 text-sm" key={item.id}>{t("Application #")}{item.id} {t("· Admin #")}{item.actorId ?? "—"} · <time dateTime={item.removedAt}>{new Date(item.removedAt).toLocaleString()}</time></li>)}</ul>
        </section>
      </>}
      <ConfirmActionDialog isOpen={confirmedId !== null} title={t("Remove this resume permanently?")} description={`The submitted PDF for application #${confirmedId ?? ""} will be removed. The application history will remain available.`} confirmLabel={t("Remove resume")} onCancel={() => setConfirmedId(null)} onConfirm={remove} />
    </main>
  );
}
