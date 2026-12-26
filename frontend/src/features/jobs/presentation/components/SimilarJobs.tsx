import Link from "next/link";
import type { JobListing } from "@/features/jobs/domain/entities/JobListing";
import { formatSalary } from "@/features/jobs/presentation/jobListingPresentation";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";

/** `path` is the page that shows one job, without its number. */
export function SimilarJobs({ jobs, path, language }: Readonly<{ jobs: JobListing[]; path: string; language: JobSearchLanguage }>) {
  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby="similar-jobs" className="mt-8">
      <h2 id="similar-jobs" className="text-xl font-bold">{jobSearchText(language, "Similar jobs")}</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {jobs.map((job) => (
          <li key={job.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold [overflow-wrap:anywhere]">
              <Link href={`${path}/${job.id}`} className="text-emerald-800 underline underline-offset-4 hover:text-emerald-950">{job.title}</Link>
            </h3>
            <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{job.employerName} · {job.location}</p>
            <p className="mt-2 text-sm font-semibold text-slate-800">
              {formatSalary(job.salary.minimum, job.salary.currency, language)} - {formatSalary(job.salary.maximum, job.salary.currency, language)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
