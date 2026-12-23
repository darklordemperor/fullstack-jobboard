import type { JobListingDetails } from "../domain/entities/JobListing";
import { publicJobUrl } from "./publicJobUrl";

export function jobPosting(job: JobListingDetails, now = Date.now()) {
  if (job.status !== "published" || (job.applicationDeadline && !(Date.parse(job.applicationDeadline + "T23:59:59.999+07:00") > now))) return null;
  const type = { full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", remote: undefined, internship: "INTERN", temporary: "TEMPORARY" };
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    url: publicJobUrl("/jobs/" + job.id),
    title: job.title,
    description: job.description,
    datePosted: job.publishedAt,
    validThrough: job.applicationDeadline ? job.applicationDeadline + "T23:59:59+07:00" : undefined,
    employmentType: type[job.employmentType],
    hiringOrganization: { "@type": "Organization", name: job.company?.name || job.employerName, logo: job.companyLogoUrl },
    jobLocation: job.location.toLowerCase() === "remote" ? undefined : { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.location } },
    jobLocationType: job.workMode === "remote" || job.employmentType === "remote" ? "TELECOMMUTE" : undefined,
    baseSalary: { "@type": "MonetaryAmount", currency: job.salary.currency,
      value: { "@type": "QuantitativeValue", minValue: job.salary.minimum, maxValue: job.salary.maximum, unitText: "MONTH" } },
  }).replaceAll("<", "\\u003c");
}
