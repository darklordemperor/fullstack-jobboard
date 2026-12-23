"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { JobOffer } from "@/features/applications/domain/entities/JobApplication";
import { jobDateTimeFormatter } from "@/infrastructure/localization/jobSearchLanguage";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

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

function OfferCountdown({ expires }: { expires: string }) {
  const t = useJobBoardText();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.ceil((Date.parse(expires) - now) / 60000);
  return <span className="block text-amber-900">{minutes > 0 ? t("Time remaining") + " · " + Math.floor(minutes / 60) + " " + t("hours") + " " + minutes % 60 + " " + t("minutes") : t("Job offer expired")}</span>;
}

export function JobOfferCard({ offer, children }: { offer: JobOffer; children?: ReactNode }) {
  const t = useJobBoardText();
  const formatter = jobDateTimeFormatter(useJobSearchLanguage());

  return (
    <section className={`min-w-0 rounded-lg border p-4 ${statusStyles[offer.status]}`}>
      <h2 className="text-sm font-bold text-slate-950">{t(statusLabels[offer.status])}</h2>
      <p className="mt-1 text-xs text-slate-600">
        {t("Sent")} <time dateTime={offer.sentAt}>{formatter.format(new Date(offer.sentAt))}</time>
        {offer.resolvedAt ? (
          <> · {t("Resolved")} <time dateTime={offer.resolvedAt}>{formatter.format(new Date(offer.resolvedAt))}</time></>
        ) : null}
      </p>
      {offer.expiresAt ? (
        <p className="mt-2 text-sm font-semibold text-slate-800">
          {t("Response deadline")} <time dateTime={offer.expiresAt}>{formatter.format(new Date(offer.expiresAt))}</time> ({formatter.resolvedOptions().timeZone})
          {offer.status === "pending" && <OfferCountdown expires={offer.expiresAt} />}
        </p>
      ) : null}
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">{offer.terms}</p>
      {children}
    </section>
  );
}
