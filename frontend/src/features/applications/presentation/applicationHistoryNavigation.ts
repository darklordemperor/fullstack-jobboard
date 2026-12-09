import type { JobApplicationStatus } from "@/features/applications/domain/entities/JobApplication";

export const APPLICATION_HISTORY_PATH = "/jobseeker/applications";

export const applicationStatusLabels: Record<JobApplicationStatus, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
  hired: "Hired",
  withdrawn: "Withdrawn",
};

interface HistoryFilters {
  search: string;
  status: JobApplicationStatus | undefined;
  page: number;
}

export function normalizeApplicationSearch(value: string): string {
  return value.trim().slice(0, 100).trimEnd();
}

export function readApplicationHistoryFilters(params: Pick<URLSearchParams, "get">): HistoryFilters {
  const status = params.get("status");
  const rawPage = params.get("page");
  const page = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 1;

  return {
    search: normalizeApplicationSearch(params.get("search") ?? ""),
    status: status && Object.hasOwn(applicationStatusLabels, status) ? status as JobApplicationStatus : undefined,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

function applicationHistoryQuery({ search, status, page }: HistoryFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  if (status) query.set("status", status);
  if (page > 1) query.set("page", String(page));
  return query;
}

export function applicationHistoryHref(filters: HistoryFilters): string {
  const query = applicationHistoryQuery(filters);
  return query.size ? `${APPLICATION_HISTORY_PATH}?${query}` : APPLICATION_HISTORY_PATH;
}

export function jobDetailFromHistoryHref(jobListingId: number, filters: HistoryFilters): string {
  const query = applicationHistoryQuery(filters);
  query.set("from", "applications");
  return `/jobseeker/browse/${jobListingId}?${query}`;
}

export function applicationDetailFromHistoryHref(applicationId: number, filters: HistoryFilters): string {
  const query = applicationHistoryQuery(filters);
  const path = `${APPLICATION_HISTORY_PATH}/${applicationId}`;
  return query.size ? `${path}?${query}` : path;
}
