import { LinkPendingLabel } from "@/components/ui/LinkPendingLabel";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { ReactNode } from "react";
import Link from "next/link";
import type { JobListing } from "@/features/jobs/domain/entities/JobListing";
import { employmentTypeLabels, formatSalary } from "../jobListingPresentation";
import { JobListingCompanyBadge } from "./JobListingCompanyBadge";
import { Deadline } from "./Deadline";

function postedLabel(publishedAt: string, language: JobSearchLanguage): string {
  const milliseconds = Date.now() - new Date(publishedAt).getTime();
  const days = Math.max(0, Math.floor(milliseconds / 86_400_000));

  if (days === 0) return jobSearchText(language, "Posted today");
  if (days === 1) return jobSearchText(language, "Posted yesterday");

  return language === "th" ? `ลงประกาศเมื่อ ${days} วันที่แล้ว` : `Posted ${days} days ago`;
}

interface JobListingCardProps {
  language?: JobSearchLanguage;
  job: JobListing;
  href: string;
  actions?: ReactNode;
}

export function JobListingCard({ language = "en", job, href, actions }: JobListingCardProps) {
  return (
    <article
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow-md"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <JobListingCompanyBadge key={job.companyLogoUrl} logoUrl={job.companyLogoUrl} />

        <div className="min-w-0 flex-1">
          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold text-slate-950">{job.title}</h3>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {job.employerName}
              </p>
            </div>
            {actions}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {job.location}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {jobSearchText(language, employmentTypeLabels[job.employmentType])}
              {job.workMode && job.employmentType !== "remote" && " · " + jobSearchText(language, {onsite:"On-site",hybrid:"Hybrid",remote:"Remote"}[job.workMode])}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {job.category}
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-base font-bold text-slate-950">
                {formatSalary(job.salary.minimum, job.salary.currency, language)} -{" "}
                {formatSalary(job.salary.maximum, job.salary.currency, language)}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {postedLabel(job.publishedAt, language)} {job.applicationDeadline && <Deadline date={job.applicationDeadline} language={language} />}
              </p>
            </div>
            <Link
              href={href}
              className="rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            >
              <LinkPendingLabel>{jobSearchText(language, "View role")}</LinkPendingLabel>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
