"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useId, useState } from "react";
import { listJobOffers } from "@/features/applications/composition/applicationDependencies";
import type { JobOfferHistoryPage } from "@/features/applications/domain/entities/JobApplication";
import { JobOfferCard } from "@/features/applications/presentation/components/JobOfferCard";

export function JobOfferHistory({ applicationId }: { applicationId: number }) {
  const t = useJobBoardText();
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [result, setResult] = useState<JobOfferHistoryPage | null>(null);
  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const [failedPage, setFailedPage] = useState<number | null>(null);

  async function load(page: number) {
    setPendingPage(page);
    setFailedPage(null);
    try {
      setResult(await listJobOffers.execute(applicationId, page));
    } catch {
      setFailedPage(page);
    } finally {
      setPendingPage(null);
    }
  }

  const pagination = result?.pagination;

  return (
    <div>
      <button
        type="button"
        aria-controls={panelId}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && pendingPage === null) void load(pagination?.currentPage ?? 1);
        }}
        className="text-sm font-bold text-emerald-800 hover:underline"
      >
        {isOpen ? t("Hide offer history") : t("View offer history")}
      </button>
      <section id={panelId} hidden={!isOpen} aria-label={t("Offer history")} aria-busy={pendingPage !== null} className="mt-3 space-y-3">
        {pendingPage !== null && !result ? <LoadingSkeleton label={t("Loading offer history…")} shape="rows" count={2} /> : null}
        {failedPage !== null ? (
          <div className="text-sm text-rose-700">
            <p role="alert">{t("Offer history could not be loaded.")}</p>
            <button type="button" onClick={() => void load(failedPage)} className="mt-1 font-bold underline">{t("Try again")}</button>
          </div>
        ) : null}
        {result?.items.map((offer) => <JobOfferCard key={offer.id} offer={offer} />)}
        {result && !result.items.length ? <p className="text-sm text-slate-600">{t("No job offers on this application.")}</p> : null}
        {pagination && pagination.lastPage > 1 ? (
          <nav aria-label={t("Offer history pages")} className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={() => void load(pagination.currentPage - 1)} disabled={pendingPage !== null || pagination.currentPage <= 1} className="rounded-md border border-slate-300 px-3 py-2 font-semibold disabled:opacity-50">{t("Previous")}</button>
            <span>{t("Page")} {pagination.currentPage} {t("of")} {pagination.lastPage}</span>
            <button type="button" onClick={() => void load(pagination.currentPage + 1)} disabled={pendingPage !== null || pagination.currentPage >= pagination.lastPage} className="rounded-md border border-slate-300 px-3 py-2 font-semibold disabled:opacity-50">{t("Next")}</button>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
