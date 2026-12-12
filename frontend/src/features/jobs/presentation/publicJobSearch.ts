import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import { publicationWindows, type EmploymentType } from "@/features/jobs/domain/entities/JobListing";
import { employmentTypeLabels } from "./jobListingPresentation";

type SearchParams = Record<string, string | string[] | undefined>;

function readText(value: SearchParams[string]): string | undefined {
  return typeof value === "string" ? value.trim().slice(0, 100) || undefined : undefined;
}

function readInteger(value: SearchParams[string]): number | undefined {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function readPublicJobSearch(params: SearchParams): JobSearchFilters {
  const types = Array.isArray(params.employmentType)
    ? params.employmentType
    : [params.employmentType];
  const allowedTypes = Object.keys(employmentTypeLabels) as EmploymentType[];
  const salaryCap = readInteger(params.salaryCap);
  const salaryFloor = readInteger(params.salaryFloor);

  return {
    workMode: params.workMode === "onsite" || params.workMode === "hybrid" || params.workMode === "remote" ? params.workMode : undefined,
    keyword: readText(params.keyword),
    location: readText(params.location),
    category: readText(params.category),
    employmentTypes: allowedTypes.filter((type) => types.includes(type)),
    salaryCap: salaryCap !== undefined && salaryCap <= 10_000_000 ? salaryCap : undefined,
    salaryFloor: salaryFloor !== undefined && salaryFloor <= 10_000_000 ? salaryFloor : undefined,
    sort: params.sort === "closing_soon" || params.sort === "salary_desc" || params.sort === "relevance" ? params.sort : "newest",
    postedWithinDays: publicationWindows.find((days) => String(days) === params.postedWithinDays),
    closingWithinDays: ([3, 7, 14] as const).find((days) => String(days) === params.closingWithinDays),
    page: Math.max(1, readInteger(params.page) ?? 1),
    perPage: 8,
  };
}

export function publicJobSearchHref(filters: JobSearchFilters, page: number): string {
  const query = new URLSearchParams();
  if (filters.workMode) query.set("workMode", filters.workMode);
  if (filters.keyword) query.set("keyword", filters.keyword);
  if (filters.location) query.set("location", filters.location);
  if (filters.category) query.set("category", filters.category);
  if (filters.salaryCap !== undefined) query.set("salaryCap", String(filters.salaryCap));
  if (filters.salaryFloor !== undefined) query.set("salaryFloor", String(filters.salaryFloor));
  if (filters.sort !== "newest") query.set("sort", filters.sort);
  if (filters.postedWithinDays) query.set("postedWithinDays", String(filters.postedWithinDays));
  if (filters.closingWithinDays) query.set("closingWithinDays", String(filters.closingWithinDays));
  for (const type of filters.employmentTypes) query.append("employmentType", type);
  if (page > 1) query.set("page", String(page));
  return query.size ? "/jobs?" + query.toString() : "/jobs";
}
