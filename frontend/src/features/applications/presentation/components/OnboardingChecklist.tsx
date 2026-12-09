"use client";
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
          {data.filter((task) => task.completedAt).length} of {data.length}{" "}
          complete
        </p>
      )}
      {data?.map((task) => (
        <div className="my-3" key={task.id}>
          <strong>{task.title}</strong>
          <p>
            {task.responsible} · Due {task.dueOn}
          </p>
          {task.completedAt
            ? "Completed"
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
