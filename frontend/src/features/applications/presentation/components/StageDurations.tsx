"use client";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState } from "react";
import { useRecruitingPanel } from "../hooks/useRecruitingPanel";
export function StageDurations({ query }: { query: string }) {
  const t = useJobBoardText();
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const { data, notice } = useRecruitingPanel<{
    stages: {
      stage: string;
      averageHours?:number|null;
      compliance?:number|null;
      overdue?:number|null;
      medianHours: number | null;
      completed: number;
      waiting: number;
      waitingMedianHours: number | null;
    }[];
    applications: { id: number; title: string; name: string }[];
    lastPage: number;
  }>(
    `/api/v1/employer/job-listings/stage-durations?${query}&page=${page}${stage ? "&stage=" + stage : ""}`,
  );
  return (
    <section className="recruiting-panel mt-4 space-y-3 rounded-xl border bg-white p-5">
      <h2 className="font-bold">{t("Time in hiring stages")}</h2>
      {data?.stages.slice().sort((a,b) => (b.waitingMedianHours ?? -1) - (a.waitingMedianHours ?? -1)).map((row) => (
        <div key={row.stage}>
          <p className="text-sm text-slate-700">{t("Average hours to change stage")} · {row.averageHours ?? "—"} · {t("On time at current limits")} · {row.compliance==null?"—":row.compliance+"%"} · {t("Overdue")} · {row.overdue??"—"}</p>
          <strong>{row.stage}</strong> · {row.completed} {t("moved on (median")}{" "}
          {row.medianHours ?? "—"} {t("hours) ·")}{" "}
          <button
            className="underline"
            onClick={() => {
              setStage(row.stage);
              setPage(1);
            }}
          >
            {row.waiting} {t("waiting")}
          </button>{" "}
          {t("(median")} {row.waitingMedianHours ?? "—"} {t("hours)")}
        </div>
      ))}
      {stage && <h3>{t("Waiting in")} {stage}</h3>}
      {data?.applications.map((row) => (
        <Link
          className="block underline"
          key={row.id}
          href={`/employer/applications/${row.id}`}
        >
          {row.name} · {row.title}
        </Link>
      ))}
      {data && data.lastPage > 1 && (
        <div>
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            {t("Previous")}
          </button>{" "}
          <button
            disabled={page === data.lastPage}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </button>
        </div>
      )}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
