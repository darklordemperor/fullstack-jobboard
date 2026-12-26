import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { formatJobDate, type JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { ReactNode } from "react";
import Link from "next/link";
import type { JobListingDetails } from "@/features/jobs/domain/entities/JobListing";
import { employmentTypeLabels, formatSalary } from "../jobListingPresentation";

interface JobListingDetailsPanelProps {
  language?: JobSearchLanguage;
  jobListing: Pick<JobListingDetails, "title" | "employerName" | "company" | "description" | "location" | "workMode" | "employmentType" | "category" | "salary" | "applicationDeadline" | "screeningQuestions"> & {
    publishedAt: string | null;
  };
  bookmark?: ReactNode;
  share?: ReactNode;
  report?: ReactNode;
  children: ReactNode;
}

export function JobListingDetailsPanel({ language = "en", jobListing, bookmark, share, report, children }: JobListingDetailsPanelProps) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            {jobSearchText(language, employmentTypeLabels[jobListing.employmentType])}
              {jobListing.workMode && jobListing.employmentType !== "remote" && " · " + jobSearchText(language, {onsite:"On-site",hybrid:"Hybrid",remote:"Remote"}[jobListing.workMode])}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {jobListing.category}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {jobListing.location}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          {jobListing.title}
        </h1>
        <p className="mt-2 text-lg font-semibold text-slate-600">
          {jobListing.company ? (
            <Link href={`/jobs/companies/${jobListing.company.id}`} className="text-emerald-800 underline underline-offset-4 hover:text-emerald-950">
              {jobListing.company.name}
            </Link>
          ) : jobListing.employerName}
        </p>

        <div className="mt-7 border-t border-slate-100 pt-7">
          <h2 className="text-xl font-bold text-slate-950">{jobSearchText(language, "About this role")}</h2>
          <p className="mt-4 whitespace-pre-line leading-7 text-slate-700">
            {jobListing.description}
          </p>
        </div>
        {jobListing.screeningQuestions?.length ? (
          <section aria-label={jobSearchText(language, "Screening questions in this listing")} className="mt-7 border-t border-slate-100 pt-7">
            <h2 className="text-xl font-bold">{jobSearchText(language, "Screening questions")}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
              {jobListing.screeningQuestions.map((question, index) => (
                <li key={index} className="[overflow-wrap:anywhere]">{question.prompt} · {question.required ? jobSearchText(language, "Required") : jobSearchText(language, "Optional")}</li>
              ))}
            </ol>
          </section>
        ) : null}
      </article>

      <aside className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {jobSearchText(language, "Monthly salary")}
        </p>
        <p className="mt-2 text-xl font-bold text-slate-950">
          {formatSalary(jobListing.salary.minimum, jobListing.salary.currency, language)} -{" "}
          {formatSalary(jobListing.salary.maximum, jobListing.salary.currency, language)}
        </p>
        <Link href={{ pathname: "/jobs/salaries", query: { category: jobListing.category } }} className="mt-1 inline-block text-sm font-semibold text-emerald-700 hover:underline">
          {jobSearchText(language, "Compare salaries in this category")}
        </Link>

        {bookmark}
        {share}

        <dl className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm">
          <div>
            <dt className="font-semibold text-slate-500">{jobSearchText(language, "Location")}</dt>
            <dd className="mt-1 font-bold text-slate-900">{jobListing.location}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">{jobSearchText(language, "Employment type")}</dt>
            <dd className="mt-1 font-bold text-slate-900">
              {jobSearchText(language, employmentTypeLabels[jobListing.employmentType])}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">{jobSearchText(language, "Date posted")}</dt>
            <dd className="mt-1 font-bold text-slate-900">
              {jobListing.publishedAt ? formatJobDate(jobListing.publishedAt, language) : jobSearchText(language, "On publication")}
            </dd>
          </div>
          {jobListing.applicationDeadline ? (
            <div>
              <dt className="font-semibold text-slate-500">{jobSearchText(language, "Application deadline")}</dt>
              <dd className="mt-1 font-bold text-slate-900">
                <time dateTime={jobListing.applicationDeadline}>
                  {formatJobDate(jobListing.applicationDeadline, language, true)}
                </time>
                <span className="ml-1 text-xs font-medium text-slate-600">{jobSearchText(language, "(end of day, Thailand)")}</span>
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-6 border-t border-slate-100 pt-6">
          {children}
        </div>
        {report}
      </aside>
    </div>
  );
}
