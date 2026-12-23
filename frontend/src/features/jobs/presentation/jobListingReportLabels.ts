import type { components } from "@/infrastructure/http/generated/openapi";

type ReportCategory = components["schemas"]["JobListingReportCategory"];

export const jobListingReportCategories: ReadonlyArray<{ value: ReportCategory; label: string }> = [
  { value: "suspected_scam", label: "Suspected scam" },
  { value: "misleading", label: "Misleading information" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "other", label: "Other" },
];

export function jobListingReportCategoryLabel(category: ReportCategory): string {
  return jobListingReportCategories.find((entry) => entry.value === category)?.label ?? category;
}
