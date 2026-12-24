"use client";

import { jobPageNumber, jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { JobSearchResult } from "@/features/jobs/domain/entities/JobListing";

interface JobListingPaginationProps {
  page: number;
  pagination: JobSearchResult["pagination"];
  onPage: (page: number) => void;
}

export function JobListingPagination({ page, pagination, onPage }: JobListingPaginationProps) {
  const language = useJobSearchLanguage();

  return (
    <nav
      aria-label={jobSearchText(language, "Job listing pages")}
      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3"
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(Math.max(1, page - 1))}
        className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {jobSearchText(language, "Previous")}
      </button>
      <span className="text-sm font-medium text-slate-600">
        {jobPageNumber(language, pagination.currentPage, pagination.lastPage)}
      </span>
      <button
        type="button"
        disabled={page >= pagination.lastPage}
        onClick={() => onPage(page + 1)}
        className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {jobSearchText(language, "Next")}
      </button>
    </nav>
  );
}
