"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { JobOffer } from "@/features/applications/domain/entities/JobApplication";
import { JobOfferCard } from "@/features/applications/presentation/components/JobOfferCard";
import { JobOfferHistory } from "@/features/applications/presentation/components/JobOfferHistory";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function JobOfferSection({ applicationId, offer, hiringTargetReached, pendingActions, sendForm }: {
  applicationId: number;
  offer: JobOffer | null;
  hiringTargetReached: boolean;
  pendingActions?: ReactNode;
  sendForm?: ReactNode;
}) {
  const t = useJobBoardText();
  const [expiredOfferId, setExpiredOfferId] = useState<string | null>(null);
  const pendingId = offer?.status === "pending" ? offer.id : null;
  const deadline = offer?.expiresAt;

  useEffect(() => {
    if (!pendingId || !deadline) return;

    const end = Date.parse(deadline);
    if (!Number.isFinite(end)) return;
    let timer: number;
    const checkDeadline = () => {
      const remaining = end - Date.now();
      if (remaining <= 0) {
        setExpiredOfferId(pendingId);
      } else {
        timer = window.setTimeout(checkDeadline, Math.min(remaining, 2_147_483_647));
      }
    };
    timer = window.setTimeout(checkDeadline, 0);

    return () => window.clearTimeout(timer);
  }, [pendingId, deadline]);

  const current = offer && pendingId !== null && pendingId === expiredOfferId
    ? { ...offer, status: "expired" as const, resolvedAt: offer.expiresAt }
    : offer;

  return (
    <div className="min-w-0 space-y-3">
      {hiringTargetReached && (current?.status === "pending" || sendForm != null) ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
          {t("All openings for this job have been filled.")}
        </p>
      ) : null}
      {current ? (
        <JobOfferCard offer={current}>
          {current.status === "pending" ? pendingActions : null}
        </JobOfferCard>
      ) : null}
      {current ? <JobOfferHistory key={`${current.id}:${current.status}`} applicationId={applicationId} /> : null}
      {!hiringTargetReached && current?.status !== "pending" ? sendForm : null}
    </div>
  );
}
