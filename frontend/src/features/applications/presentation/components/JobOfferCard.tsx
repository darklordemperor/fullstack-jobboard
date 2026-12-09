import type { ReactNode } from "react";
import type { JobOffer } from "@/features/applications/domain/entities/JobApplication";

const statusLabels: Record<JobOffer["status"], string> = {
  pending: "Job offer awaiting response",
  accepted: "Job offer accepted",
  declined: "Job offer declined",
  cancelled: "Job offer cancelled",
  revoked: "Job offer withdrawn",
  expired: "Job offer expired",
};

const statusStyles: Record<JobOffer["status"], string> = {
  pending: "border-amber-200 bg-amber-50",
  accepted: "border-emerald-200 bg-emerald-50",
  declined: "border-slate-200 bg-slate-50",
  cancelled: "border-slate-200 bg-slate-50",
  revoked: "border-slate-200 bg-slate-50",
  expired: "border-slate-200 bg-slate-50",
};

export function JobOfferCard({ offer, children }: { offer: JobOffer; children?: ReactNode }) {
  const formatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

  return (
    <section className={`min-w-0 rounded-lg border p-4 ${statusStyles[offer.status]}`}>
      <h2 className="text-sm font-bold text-slate-950">{statusLabels[offer.status]}</h2>
      <p className="mt-1 text-xs text-slate-600">
        Sent <time dateTime={offer.sentAt}>{formatter.format(new Date(offer.sentAt))}</time>
        {offer.resolvedAt ? (
          <> · Resolved <time dateTime={offer.resolvedAt}>{formatter.format(new Date(offer.resolvedAt))}</time></>
        ) : null}
      </p>
      {offer.expiresAt ? (
        <p className="mt-2 text-sm font-semibold text-slate-800">
          Response deadline <time dateTime={offer.expiresAt}>{formatter.format(new Date(offer.expiresAt))}</time> ({formatter.resolvedOptions().timeZone})
        </p>
      ) : null}
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">{offer.terms}</p>
      {children}
    </section>
  );
}
