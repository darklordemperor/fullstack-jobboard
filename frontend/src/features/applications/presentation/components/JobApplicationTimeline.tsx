import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { JobApplicationDetail, JobApplicationTimelineEvent } from "@/features/applications/domain/entities/JobApplication";

const eventLabels: Record<JobApplicationTimelineEvent["type"], string> = {
  message_posted: "Application message",
  onboarding_completed: "Onboarding task completed",
  application_submitted: "Application submitted",
  application_reviewing: "Application moved to review",
  application_shortlisted: "Applicant shortlisted",
  application_rejected: "Application rejected",
  application_hired: "Application marked as hired",
  application_withdrawn: "Application withdrawn",
  interview_scheduled: "Interview scheduled",
  interview_rescheduled: "Interview rescheduled",
  interview_confirmed: "Attendance confirmed",
  interview_cancelled: "Interview cancelled",
  interview_completed: "Interview completed",
  interview_declined: "Interview declined",
  interview_no_show: "Interview marked as a no-show",
  interview_reschedule_requested: "Interview reschedule requested",
  interview_reschedule_accepted: "Reschedule request accepted",
  interview_reschedule_rejected: "Reschedule request declined",
  offer_sent: "Job offer sent",
  offer_accepted: "Job offer accepted",
  offer_declined: "Job offer declined",
  offer_cancelled: "Job offer cancelled",
  offer_revoked: "Job offer withdrawn",
  offer_expired: "Job offer expired",
};


export function eventDestination(type: string, offer: boolean, onboarding: boolean) {
  if(type.startsWith("message_"))return "#application-messages";
  if(type.startsWith("interview_"))return "/jobseeker/interviews";
  if(type.startsWith("onboarding_") && onboarding)return "#candidate-onboarding";
  if(type.startsWith("offer_") && offer)return "#candidate-offer";
  return "#application-next-step";
}

export function JobApplicationTimeline({ timeline, onPage, candidate, offer, onboarding }: { candidate?:boolean; offer?:boolean; onboarding?:boolean; timeline: JobApplicationDetail["timeline"]; onPage: (page: number) => void }) {
  const t = useJobBoardText();
  const lang = useJobSearchLanguage();
  const timestamp = new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", {
    dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Bangkok"
  });
  const { items, pagination } = timeline;
  return (
    <section aria-labelledby="application-timeline-title" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="application-timeline-title" className="text-lg font-bold">{t("Application timeline")}</h2>
      <p className="text-xs text-slate-500">{t("Bangkok time")}</p>
      {items.length ? (
        <ol className="mt-4 divide-y divide-slate-100 border-l-2 border-emerald-200 pl-4">
          {items.map((event) => (
            <li key={event.key} className="py-3 first:pt-1 last:pb-1">
              <p className="text-sm font-semibold text-slate-900">{candidate?<a className="underline" href={eventDestination(event.type,!!offer,!!onboarding)}>{t(eventLabels[event.type])}</a>:t(eventLabels[event.type])}</p>
              <time dateTime={event.occurredAt} className="text-xs text-slate-500">{timestamp.format(new Date(event.occurredAt))}</time>
              {event.relatedAt ? (
                <p className="mt-1 text-xs text-slate-600">
                  {t(event.type === "offer_sent" ? "Response deadline" : event.type === "interview_reschedule_requested" ? "Proposed time" : "Scheduled for")}{" "}
                  <time dateTime={event.relatedAt}>{timestamp.format(new Date(event.relatedAt))}</time>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 text-sm text-slate-600">{t("No activity on this page.")}</p>}
      {pagination.lastPage > 1 ? (
        <nav aria-label={t("Timeline pages")} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
          <button type="button" disabled={pagination.currentPage <= 1} onClick={() => onPage(pagination.currentPage - 1)} className="rounded-md border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50">{t("Newer")}</button>
          <span>{t("Page")} {pagination.currentPage} {t("of")} {pagination.lastPage}</span>
          <button type="button" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => onPage(pagination.currentPage + 1)} className="rounded-md border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50">{t("Older")}</button>
        </nav>
      ) : null}
    </section>
  );
}
