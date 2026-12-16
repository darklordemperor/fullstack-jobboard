"use client";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import { useRecruitingPanel } from "@/features/applications/presentation/hooks/useRecruitingPanel";
import { InterviewAvailabilityMessage } from "./InterviewAvailabilityMessage";

type Choice = {
  id: number;
  startsAt: string;
  minutes: number;
  location: string;
};
export function InterviewChoicePanel({
  applicationId,
  employer,
}: {
  applicationId: number;
  employer: boolean;
}) {
  const t = useJobBoardText();
  const path = `/api/v1/job-applications/${applicationId}/times`;
  const { data, busy, notice, submit } = useRecruitingPanel<Choice[]>(path);
  const [times, setTimes] = useState([""]);
  return (
    <section className="recruiting-panel space-y-3 rounded-xl border bg-white p-5">
      <h2 className="font-bold">{t("Interview time options")}</h2>
      {employer && (
        <form
          className="grid gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            if (
              await submit(
                path,
                {
                  times: times.map((t) => new Date(t).toISOString()),
                  minutes: Number(fields.get("minutes")),
                  location: fields.get("location"),
                },
                "Times published.",
              )
            )
              setTimes([""]);
          }}
        >
          <p>
            {t(
              "Shortlisted candidates for this listing can reserve one of these times.",
            )}
          </p>
          {times.map((time, i) => (
            <label key={i}>
              {t("Option")} {i + 1}{" "}
              <input
                required
                type="datetime-local"
                value={time}
                onChange={(e) =>
                  setTimes(times.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            </label>
          ))}
          <button
            type="button"
            disabled={times.length >= 12}
            onClick={() => setTimes([...times, ""])}
          >
            {t("Add another time")}
          </button>
          <label>
            {t("Duration in minutes")}{" "}
            <input
              type="number"
              name="minutes"
              min="15"
              max="480"
              defaultValue="30"
              required
            />
          </label>
          <label>
            {t("Meeting location")}{" "}
            <input name="location" maxLength={255} required />
          </label>
          <button type="submit" disabled={busy}>{t("Publish time options")}</button>
        </form>
      )}
      {data?.map((row) => (
        <div key={row.id}>
          {new Date(row.startsAt).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "long",
          })}{" "}
          · {row.minutes} {t("min ·")} {row.location}
          {!employer && (
            <button
              disabled={busy}
              className="ml-3 underline"
              onClick={() =>
                submit(path + "/" + row.id, {}, "Interview reserved.")
              }
            >
              {t("Reserve this time")}
            </button>
          )}
        </div>
      ))}
      {data?.length === 0 && <p>{t("No times available.")}</p>}
      {!employer && data && <InterviewAvailabilityMessage applicationId={applicationId} />}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
