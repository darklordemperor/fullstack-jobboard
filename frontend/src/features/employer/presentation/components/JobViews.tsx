"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

type Views = operations["getJobViews"]["responses"][200]["content"]["application/json"]["data"];

/** Give this a key made of the dates, so a new period starts on page one. */
export function JobViews({ from, to }: Readonly<{ from: string; to: string }>) {
  const t = useJobBoardText();
  const numbers = new Intl.NumberFormat(useJobSearchLanguage() === "th" ? "th-TH" : "en-US");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Views>();
  const [failed, fail] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<{ data: Views }>("/api/v1/employer/workday/analytics/views", { params: { from, to, page }, signal: abort.signal })
      .then((response) => { if (!abort.signal.aborted) setData(response.data.data); })
      .catch(() => { if (!abort.signal.aborted) fail(true); });
    return () => abort.abort();
  }, [from, to, page]);

  const rate = (value: number | null) => value === null ? "–" : `${numbers.format(value)}%`;
  const headings = ["Listing", "Views", "Applications", "Views to applications"];

  return (
    <section aria-labelledby="job-views" className="space-y-3 rounded-xl border bg-white p-5">
      <h2 id="job-views" className="text-lg font-bold">{t("Job views")}</h2>
      {failed && <p role="alert">{t("Could not load analytics")}</p>}
      {!failed && !data && <p role="status">{t("Loading…")}</p>}
      {data && !failed && (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {[["Views", numbers.format(data.views)], ["Applications", numbers.format(data.applications)], ["Views to applications", rate(data.rate)]].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-slate-600">{t(label)}</dt><dd className="text-2xl font-bold">{value}</dd></div>
            ))}
          </dl>
          {data.items.length === 0 ? <p>{t("No activity")}</p> : (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="job-views">
              <table className="w-full text-left text-sm">
                <thead><tr>{headings.map((label) => <th key={label} className="p-2">{t(label)}</th>)}</tr></thead>
                <tbody>
                  {data.items.map((job) => (
                    <tr key={job.id} className="border-t">
                      <th className="p-2">{job.title}</th>
                      <td className="p-2 tabular-nums">{numbers.format(job.views)}</td>
                      <td className="p-2 tabular-nums">{numbers.format(job.applications)}</td>
                      <td className="p-2 tabular-nums">{rate(job.rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.lastPage > 1 && (
            <nav aria-label={t("Job views")} className="flex gap-3">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Previous")}</button>
              {data.page} / {data.lastPage}
              <button type="button" disabled={page >= data.lastPage} onClick={() => setPage(page + 1)}>{t("Next")}</button>
            </nav>
          )}
          <p className="text-sm text-slate-600">
            {t("A jobseeker counts once per job and day, and nobody's name is kept. People who turned off view history are left out, so the rate can be slightly too high.")}{" "}
            {data.countedSince && `${t("Counting started on")} ${data.countedSince}.`}
          </p>
        </>
      )}
    </section>
  );
}
