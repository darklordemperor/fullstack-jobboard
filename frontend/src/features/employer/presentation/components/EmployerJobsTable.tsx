"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import type { EmployerJobListingSummary, EmployerJobStatus } from "@/features/employer/domain/entities/EmployerJobListing";

export const statusLabels: Record<EmployerJobStatus, string> = {
  draft: "Draft",
  published: "Published",
  closed: "Closed",
};

function statusClassName(status: EmployerJobStatus): string {
  if (status === "published") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "draft") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function formatDate(value: string | null): string {
  if (!value) return "Not published";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(value));
}

function formatSalary(minimum: number, maximum: number, currency: string): string {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  });
  return `${formatter.format(minimum)} – ${formatter.format(maximum)}`;
}

interface EmployerJobsTableProps {
  jobs: EmployerJobListingSummary[];
  canManageListings: boolean;
  canManageApplications: boolean;
  requiresEmailVerification: boolean;
  /** The job being changed. */
  actionJobId: number | null;
  onPublish: (jobId: number) => void;
  onKeepOpen: (jobId: number) => void;
  onClose: (job: EmployerJobListingSummary) => void;
}

export function EmployerJobsTable({
  jobs, canManageListings, canManageApplications, requiresEmailVerification, actionJobId, onPublish, onKeepOpen, onClose,
}: EmployerJobsTableProps) {
  const t = useJobBoardText();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="employer-job-listings-heading"
      className="overflow-x-auto focus:outline-none focus:ring-2 focus:ring-emerald-500"
    >
      <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-bold uppercase text-slate-500">
          <tr>
            <th scope="col" className="px-5 py-3">
              {t("Job")}
            </th>
            <th scope="col" className="px-5 py-3">
              {t("Salary")}
            </th>
            <th scope="col" className="px-5 py-3">
              {t("Status")}
            </th>
            <th scope="col" className="px-5 py-3">
              {t("Candidates")}
            </th>
            <th scope="col" className="px-5 py-3">
              {t("Published")}
            </th>
            <th scope="col" className="px-5 py-3">
              {t("Actions")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {jobs.map((job) => (
            <tr key={job.id} className="group hover:bg-slate-50">
              <th
                scope="row"
                className="sticky left-0 bg-white px-5 py-4 text-left font-normal group-hover:bg-slate-50"
              >
                <p className="font-bold text-slate-950">{job.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {job.location} · {job.category}
                </p>
              </th>
              <td className="px-5 py-4 font-semibold text-slate-700">
                {formatSalary(
                  job.salary.minimum,
                  job.salary.maximum,
                  job.salary.currency,
                )}
              </td>
              <td className="px-5 py-4">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusClassName(job.status)}`}
                >
                  {t(statusLabels[job.status])}
                </span>
                {job.moderationHidden ? (
                  <p className="mt-1 text-xs font-semibold text-amber-800">{t("Hidden by moderation")}</p>
                ) : null}
                {job.openCheck ? (
                  <p className="mt-1 text-xs font-semibold text-amber-800">
                    {t(job.openCheck === "unanswered" ? "May be out of date" : "Still accepting applications?")}
                  </p>
                ) : null}
              </td>
              <td className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-800">
                    {job.applicationsCount}{" "}
                    {job.applicationsCount === 1 ? t("applicant") : t("applicants")}
                  </span>
                  {job.shortlistedCount > 0 ? (
                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700 ring-1 ring-sky-200">
                      {job.shortlistedCount} {t("shortlisted")}
                    </span>
                  ) : null}
                  {job.hiringTarget !== null || job.hiredCount > 0 ? (
                    <span className="text-xs font-semibold text-slate-600">
                      {job.hiredCount}{job.hiringTarget === null ? "" : ` / ${job.hiringTarget}`} {t("hired")}
                    </span>
                  ) : null}
                </div>
              </td>
              <td className="px-5 py-4 text-slate-600">{formatDate(job.publishedAt)}</td>
              <td className="px-5 py-4">
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/employer/jobs/${job.id}/preview`}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                  >
                    {t("Preview")}
                  </Link>
                  {canManageListings && job.status !== "closed" ? (
                    <Link
                      href={`/employer/jobs/${job.id}/edit`}
                      className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                    >
                      {t(job.openCheck ? "Set closing date" : "Edit")}
                    </Link>
                  ) : null}
                  {canManageApplications ? <Link
                    href={`/employer/jobs/${job.id}/applicants`}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                  >
                    {t("Applicants (")}{job.applicationsCount})
                  </Link> : null}
                  {canManageListings && job.status === "draft" ? (
                    <button
                      type="button"
                      disabled={actionJobId === job.id || requiresEmailVerification}
                      onClick={() => onPublish(job.id)}
                      className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {requiresEmailVerification ? t("Verify email to publish") : t("Publish")}
                    </button>
                  ) : null}
                  {canManageListings && job.openCheck ? (
                    <button
                      type="button"
                      disabled={actionJobId === job.id}
                      onClick={() => onKeepOpen(job.id)}
                      className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {t("Keep open 30 days")}
                    </button>
                  ) : null}
                  {canManageListings && job.status !== "closed" ? (
                    <button
                      type="button"
                      disabled={actionJobId === job.id}
                      onClick={() => onClose(job)}
                      className="rounded-md border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50"
                    >
                      {t("Close")}
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
