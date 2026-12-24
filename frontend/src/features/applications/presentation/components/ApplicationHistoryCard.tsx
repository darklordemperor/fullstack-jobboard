"use client";

import { useJobBoardDateFormat, useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import type { JobOfferDecision } from "@/features/applications/application/dto/JobApplicationInput";
import { getResumeDownloadUrl } from "@/features/applications/composition/applicationDependencies";
import type { JobApplication, JobApplicationStatus } from "@/features/applications/domain/entities/JobApplication";
import {
  applicationDetailFromHistoryHref,
  applicationStatusLabels,
  jobDetailFromHistoryHref,
  type readApplicationHistoryFilters,
} from "@/features/applications/presentation/applicationHistoryNavigation";
import { JobOfferSection } from "./JobOfferSection";
import { PrivateFileScanStatus } from "./PrivateFileScanStatus";

const withdrawableStatuses = new Set<JobApplicationStatus>([
  "submitted",
  "reviewing",
  "shortlisted",
]);

function statusClassName(status: JobApplicationStatus): string {
  if (status === "hired") return "bg-emerald-100 text-emerald-800";
  if (status === "shortlisted") return "bg-sky-100 text-sky-800";
  if (status === "rejected") return "bg-rose-100 text-rose-800";
  if (status === "reviewing") return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

interface ApplicationHistoryCardProps {
  application: JobApplication;
  /** Carried in links, so that Back returns to the same filtered list. */
  filters: ReturnType<typeof readApplicationHistoryFilters>;
  isSaving: boolean;
  onOfferDecision: (decision: JobOfferDecision) => void;
  onWithdraw: () => void;
}

export function ApplicationHistoryCard({ application, filters, isSaving, onOfferDecision, onWithdraw }: ApplicationHistoryCardProps) {
  const dateFormat = useJobBoardDateFormat();
  const t = useJobBoardText();

  return (
    <article
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link
            href={jobDetailFromHistoryHref(application.jobListing.id, filters)}
            className="text-xl font-bold text-slate-950 hover:text-emerald-700"
          >
            {application.jobListing.title}
          </Link>
          <p className="mt-2 text-sm text-slate-500">
            {t("Applied")}{" "}
            {dateFormat.format(
              new Date(application.appliedAt),
            )}
          </p>
        </div>
        <span
          className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-bold ${statusClassName(application.status)}`}
        >
          {t(applicationStatusLabels[application.status])}
        </span>
      </div>

      <p className="mt-5 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600">
        {application.coverLetter}
      </p>

      {application.offer ? (
        <div className="mt-5">
          <JobOfferSection
            applicationId={application.id}
            offer={application.offer}
            hiringTargetReached={application.hiringTargetReached}
            pendingActions={(
              <div className="mt-4 flex flex-wrap gap-3">
                {!application.hiringTargetReached ? <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => onOfferDecision("accept")}
                  className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {t("Accept offer")}
                </button> : null}
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => onOfferDecision("decline")}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("Decline offer")}
                </button>
              </div>
            )}
          />
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Link href={applicationDetailFromHistoryHref(application.id, filters)} className="text-sm font-bold text-emerald-800 hover:underline">
          {t("View application")}
        </Link>
        <div className="text-sm">
          {application.resume.available ? (
            <a
              href={getResumeDownloadUrl.execute(application.id)}
              className="font-bold text-emerald-700 hover:underline"
            >
              {t("Download")} {application.resume.originalName ?? "resume.pdf"}
            </a>
          ) : application.resume.scanStatus ? (
            <PrivateFileScanStatus status={application.resume.scanStatus} />
          ) : (
            <span className="text-slate-600">{t("No resume attached")}</span>
          )}
        </div>
        {withdrawableStatuses.has(application.status) ? (
          <button
            type="button"
            disabled={isSaving}
            onClick={onWithdraw}
            className="rounded-md border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {t("Withdraw application")}
          </button>
        ) : null}
      </div>
    </article>
  );
}
