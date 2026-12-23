"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { ReactNode } from "react";
import type { RescheduleProposal } from "@/features/interviews/domain/entities/Interview";

const statusLabels = {
  pending: "Reschedule request pending",
  accepted: "Reschedule request accepted",
  rejected: "Reschedule request declined",
};

export function InterviewRescheduleProposalPanel({
  proposal,
  children,
}: {
  proposal: RescheduleProposal;
  children?: ReactNode;
}) {
  const t = useJobBoardText();
  const proposedTime = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: proposal.timezone,
  }).format(new Date(proposal.scheduledAt));

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
      <h3 className="font-bold text-slate-950">{statusLabels[proposal.status]}</h3>
      <p className="mt-1">
        {t("Proposed time")} <time dateTime={proposal.scheduledAt}>{proposedTime}</time> ({proposal.timezone})
      </p>
      {proposal.reason ? <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{proposal.reason}</p> : null}
      {proposal.status === "pending" ? (
        <p className="mt-2 text-slate-600">{t("The original time remains in place until the request is accepted.")}</p>
      ) : null}
      {children}
    </section>
  );
}
