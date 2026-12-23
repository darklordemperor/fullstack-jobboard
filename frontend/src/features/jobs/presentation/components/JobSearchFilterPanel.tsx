"use client";

import { JobBoardIcon } from "@/components/ui/JobBoardIcon";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import { employmentTypeLabels, formatSalary } from "../jobListingPresentation";

const desktopQuery = "(min-width: 64rem)";

function subscribeDesktop(notify: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

type ActiveFilters = Pick<JobSearchFilters, "keyword" | "location" | "category" | "employmentTypes" | "salaryCap" | "salaryFloor" | "sort" | "workMode" | "closingWithinDays" | "postedWithinDays" | "savedOnly">;

interface JobSearchFilterPanelProps {
  language?: JobSearchLanguage;
  filters: ActiveFilters;
  header?: ReactNode;
  children: ReactNode;
  initialOpen?: boolean;
}

export function JobSearchFilterPanel({ language = "en", filters, header, children, initialOpen = false }: JobSearchFilterPanelProps) {
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, () => true);
  const [openOnMobile, setOpenOnMobile] = useState(initialOpen);
  const chips = [
    filters.keyword?.trim() && `${jobSearchText(language, "Keyword")} · ${filters.keyword.trim()}`,
    filters.location && `${jobSearchText(language, "Location")} · ${filters.location}`,
    filters.category && `${jobSearchText(language, "Category")} · ${filters.category}`,
    ...filters.employmentTypes.map((type) => jobSearchText(language, employmentTypeLabels[type])),
    filters.salaryCap !== undefined && `${jobSearchText(language, "Up to")} ${formatSalary(filters.salaryCap, "THB", language)}`,
    filters.salaryFloor !== undefined && `${jobSearchText(language, "At least")} ${formatSalary(filters.salaryFloor, "THB", language)}`,
    filters.sort === "salary_desc" && jobSearchText(language, "Highest salary first"),
    filters.sort === "relevance" && jobSearchText(language, "Best match"),
    filters.sort === "closing_soon" && jobSearchText(language, "Closing soon"),
    filters.workMode && jobSearchText(language, {onsite:"On-site",hybrid:"Hybrid",remote:"Remote"}[filters.workMode]),
    filters.closingWithinDays && jobSearchText(language, `Next ${filters.closingWithinDays} days`),
    filters.postedWithinDays && jobSearchText(language, `Last ${filters.postedWithinDays} days`),
    filters.savedOnly && jobSearchText(language, "Saved jobs only"),
  ].filter((chip): chip is string => typeof chip === "string" && chip.length > 0);

  return (
    <aside aria-label={jobSearchText(language, "Job search")} className="h-fit min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {header}
      {chips.length > 0 ? (
        <ul aria-label={jobSearchText(language, "Active job filters")} className="flex flex-wrap gap-2">
          {Array.from(new Set(chips)).map((chip) => (
            <li key={chip} className="max-w-full rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 [overflow-wrap:anywhere]">
              {chip}
            </li>
          ))}
        </ul>
      ) : null}
      <details open={desktop || openOnMobile} className="group">
        <summary
          className="min-h-11 cursor-pointer list-none rounded-md border border-slate-300 px-3 py-2.5 text-sm font-bold text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden [&::-webkit-details-marker]:hidden"
          onClick={(event) => {
            event.preventDefault();
            setOpenOnMobile((open) => !open);
          }}
        >
          <span className="flex items-center gap-2">
            <JobBoardIcon name="filter" />
            <span className="group-open:hidden">{jobSearchText(language, "Show filters")}</span>
            <span className="hidden group-open:inline">{jobSearchText(language, "Hide filters")}</span>
          </span>
        </summary>
        <div className="pt-4 lg:pt-0">{children}</div>
      </details>
    </aside>
  );
}
