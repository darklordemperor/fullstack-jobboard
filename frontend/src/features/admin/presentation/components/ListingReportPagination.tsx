"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
export function ListingReportPagination({
  page,
  lastPage,
  onPage,
}: {
  page: number;
  lastPage: number;
  onPage: (page: number) => void;
}) {
  const t = useJobBoardText();
  if (lastPage < 2 && page < 2) return null;

  const buttonClass = "rounded-md border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50 disabled:opacity-50";

  return (
    <nav aria-label={t("Pagination")} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
      <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onPage(page > lastPage ? lastPage : page - 1)}>{t("Previous")}</button>
      <span>{t("Page")} {page} {t("of")} {lastPage}</span>
      <button type="button" className={buttonClass} disabled={page >= lastPage} onClick={() => onPage(page + 1)}>{t("Next")}</button>
    </nav>
  );
}
