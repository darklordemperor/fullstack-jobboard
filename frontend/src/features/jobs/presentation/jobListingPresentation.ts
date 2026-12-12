import type { EmploymentType } from "@/features/jobs/domain/entities/JobListing";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";

export const employmentTypeLabels: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  remote: "Remote",
  internship: "Internship",
  temporary: "Temporary",
};

export function formatSalary(amount: number, currency: string, language: JobSearchLanguage = "en"): string {
  return new Intl.NumberFormat(language === "th" ? "th-TH" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
