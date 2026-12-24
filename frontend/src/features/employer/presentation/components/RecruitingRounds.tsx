"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";

type RoundList = operations["listRecruitingRounds"]["responses"][200]["content"]["application/json"];
type RoundStart = operations["startRecruitingRound"]["responses"][200]["content"]["application/json"];

const metrics = {
  applications: "Applications",
  reviewed: "Reviewed",
  shortlisted: "Shortlisted",
  interviews: "Interview scheduled",
  offers: "Offer sent",
  accepted: "Offer accepted",
} as const;
const metricKeys = Object.keys(metrics) as (keyof typeof metrics)[];

export function RecruitingRounds({ id, canStart }: { id: number; canStart: boolean }) {
  const t = useJobBoardText();
  const router = useRouter();
  const [rounds, setRounds] = useState<RoundList["data"]["items"] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const endpoint = `/api/v1/employer/job-listings/${id}/rounds`;

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<RoundList>(endpoint, { signal: abort.signal }).then(({ data }) => setRounds(data.data.items)).catch(() => {
      if (!abort.signal.aborted) setError("Recruiting rounds could not be loaded.");
    });
    return () => abort.abort();
  }, [endpoint]);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const applicationDeadline = new FormData(event.currentTarget).get("applicationDeadline");
    setPending(true);
    setError("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      const { data } = await apiClient.post<RoundStart>(endpoint, { applicationDeadline });
      router.push(`/employer/jobs/${data.data.id}/edit`);
    } catch {
      setError("The new recruiting round could not be created. Check the application deadline.");
      setPending(false);
    }
  }

  function download() {
    if (!rounds?.length) return;
    const rows = [["Round", "Listing ID", ...Object.values(metrics)], ...rounds.map((round, index) => [index + 1, round.id, ...metricKeys.map((key) => round[key])])];
    const file = URL.createObjectURL(new Blob([rows.map((row) => row.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = file;
    link.download = `job-${id}-recruiting-rounds.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(file), 1000);
  }

  return (
    <section aria-label={t("Recruiting rounds")} className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-bold">{t("Recruiting rounds")}</h2>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {!rounds && !error && <LoadingSkeleton label={t("Loading recruiting rounds…")} shape="rows" />}
      <ol className="space-y-2">
        {rounds?.map((round, index) => (
          <li key={round.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{t("Round")} {index + 1} · {round.status} · {round.applications} {t("applications")}{round.deadline ? ` · Closes ${round.deadline}` : ""}</span>
            <Link className="font-semibold text-emerald-800 underline" href={`/employer/jobs/${round.id}/applicants`}>{t("Applicants")} <span className="sr-only">{t("for round")} {index + 1}</span></Link>
          </li>
        ))}
      </ol>
      {rounds && rounds.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <caption className="text-left font-bold">{t("Recruiting round comparison")}</caption>
              <thead><tr><th scope="col" className="p-2">{t("Round")}</th>{metricKeys.map((key) => <th key={key} scope="col" className="p-2">{metrics[key]}</th>)}</tr></thead>
              <tbody>{rounds.map((round, index) => (
                <tr key={round.id} className="border-t border-slate-200">
                  <th scope="row" className="p-2">{index + 1}</th>
                  {metricKeys.map((key) => <td key={key} className="p-2">{round[key]}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <button type="button" onClick={download} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-800">{t("Download round comparison CSV")}</button>
        </>
      )}
      {canStart && rounds?.at(-1)?.id === id && (
        <form onSubmit={(event) => void start(event)} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm font-semibold">{t("New round application deadline")}
            <input name="applicationDeadline" type="date" required className="min-h-11 rounded-md border border-slate-300 px-3" />
          </label>
          <button type="submit" disabled={pending} className="min-h-11 rounded-md bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-60">{t("Create next round draft")}</button>
        </form>
      )}
    </section>
  );
}
