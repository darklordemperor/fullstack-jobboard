"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { Interview } from "@/features/interviews/domain/entities/Interview";

function timeRange(startsAt: string, endsAt: string, timezone: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  return formatter.formatRange(new Date(startsAt), new Date(endsAt));
}

export function InterviewScheduleChange({ interview }: { interview: Interview }) {
  const t = useJobBoardText();
  const previous = interview.previousSlot;
  const cancelled = interview.status === "cancelled" || interview.status === "declined";
  if (!previous && !cancelled) return null;

  return (
    <section aria-label={t("Interview schedule change")} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
      <dl className="space-y-2">
        {previous ? (
          <div>
            <dt className="font-semibold">{t("Previous time")}</dt>
            <dd><time dateTime={previous.startsAt}>{timeRange(previous.startsAt, previous.endsAt, previous.timezone)}</time> · {previous.timezone}</dd>
          </div>
        ) : null}
        <div>
          <dt className="font-semibold">{cancelled ? t("Cancelled time") : t("New time")}</dt>
          <dd><time dateTime={interview.scheduledAt}>{timeRange(interview.scheduledAt, interview.endsAt, interview.timezone)}</time> · {interview.timezone}</dd>
        </div>
      </dl>
      {cancelled ? <p>{t("This interview no longer takes place, so this time is available again.")}</p> : null}
    </section>
  );
}
