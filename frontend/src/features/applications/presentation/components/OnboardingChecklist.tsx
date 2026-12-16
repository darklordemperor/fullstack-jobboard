"use client";
import { useState } from "react";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useRecruitingPanel } from "../hooks/useRecruitingPanel";

export function OnboardingChecklist({
  applicationId,
  role,
}: {
  applicationId: number;
  role: "employer" | "jobseeker";
}) {
  const t = useJobBoardText();
  const [{ today, tomorrow }] = useState(() => {
    const bangkokDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });
    const now = Date.now();
    return { today: bangkokDate.format(now), tomorrow: bangkokDate.format(now + 86_400_000) };
  });
  const path = `/api/v1/job-applications/${applicationId}/onboarding`;
  const { data, busy, notice, submit } =
    useRecruitingPanel<
      {
        id: number;
        title: string;
        responsible: string;
        dueOn: string;
        completedAt: string | null;
      }[]
    >(path);
  return (
    <section className="recruiting-panel rounded-xl border bg-white p-5">
      <h2 className="font-bold">{t("Onboarding checklist")}</h2>
      {data && (
        <p>
          {data.filter((task) => task.completedAt).length} {t("of")} {data.length}{" "}
          {t("complete")}
        </p>
      )}
      {data?.map((task) => (
        <div className="my-3" key={task.id}>
          <strong>{task.title}</strong>
          <p>
            {t(task.responsible === "employer" ? "Employer" : "Candidate")} · {t("Due date")} <time dateTime={task.dueOn}>{task.dueOn}</time>
          </p>
          {!task.completedAt && task.dueOn < today && <p className="text-sm font-semibold text-rose-800">{t("Overdue")}</p>}
          {!task.completedAt && task.dueOn >= today && task.dueOn <= tomorrow && <p className="text-sm font-semibold text-amber-800">{t("Due soon")}</p>}
          {task.completedAt
            ? t("Completed")
            : task.responsible === role && (
                <button
                  disabled={busy}
                  onClick={() =>
                    submit(path + "/" + task.id, {}, "Task completed.")
                  }
                >
                  {t("Mark complete")}
                </button>
              )}
        </div>
      ))}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
