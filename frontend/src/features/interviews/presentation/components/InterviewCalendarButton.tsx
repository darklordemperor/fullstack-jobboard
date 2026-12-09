"use client";

import { JobBoardIcon } from "@/components/ui/JobBoardIcon";
import { buildInterviewCalendarInvite, getInterviewCalendarFileName } from "@/features/interviews/domain/calendar/interviewCalendarInvite";
import type { Interview } from "@/features/interviews/domain/entities/Interview";

export function InterviewCalendarButton({ interview, className = "" }: { interview: Interview; className?: string }) {
  const cancelled = interview.status === "cancelled" || interview.status === "declined";
  if (!cancelled && interview.status !== "scheduled" && interview.status !== "confirmed") return null;

  const label = cancelled ? "Download cancellation (.ics)"
    : interview.previousSlot ? "Download updated calendar file (.ics)" : "Add to calendar (.ics)";

  function download() {
    const blob = new Blob([buildInterviewCalendarInvite(interview)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getInterviewCalendarFileName(interview);
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <button type="button" onClick={download} className={`inline-flex items-center justify-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${className}`}>
      <JobBoardIcon name="download" />
      {label}
    </button>
  );
}
