"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { getEmployerJob, updateEmployerJob } from "@/features/employer/composition/employerDependencies";
import type { EmployerJobListingDetails } from "@/features/employer/domain/entities/EmployerJobListing";
import { EmployerJobForm } from "@/features/employer/presentation/components/EmployerJobForm";

const moderationLabels = {
  hidden: "Hidden by moderation",
  pending: "Revision awaiting review",
  changes_requested: "Changes requested",
  approved: "Revision approved",
} as const;

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

function LoadingPanel() {
  const t = useJobBoardText();
  return (
    <div aria-label={t("Loading job listing")} className="space-y-4 rounded-xl border border-slate-200 bg-white p-8">
      <div className="h-8 w-2/5 animate-pulse rounded bg-slate-100" />
      <div className="h-72 animate-pulse rounded bg-slate-100" />
    </div>
  );
}

export default function EditEmployerJobPage() {
  const t = useJobBoardText();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<EmployerJobListingDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const id = Number(params.id);

  useEffect(() => {
    let active = true;

    getEmployerJob
      .execute(id)
      .then((response) => {
        if (active) setJob(response);
      })
      .catch(() => {
        if (active) setError("The job listing could not be loaded or you do not have access to it.");
      });

    return () => {
      active = false;
    };
  }, [id]);

  const moderation = job?.moderation;
  const awaitingReview = moderation?.status === "pending";
  const canSubmitForReview = Boolean(job?.moderationHidden && moderation && !awaitingReview);

  async function refreshModeration() {
    setRefreshing(true);
    setRefreshError(false);
    try {
      setJob(await getEmployerJob.execute(id));
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/employer/jobs" className="text-sm font-bold text-emerald-700 hover:text-emerald-800">
          {t("← Back to job listings")}
        </Link>

        <header className="my-5">
          <p className="text-sm font-semibold text-emerald-700">{t("Employer Portal")}</p>
          <h1 className="mt-1 text-3xl font-bold">{t("Edit job listing")}</h1>
          {job ? (
            <Link href={`/employer/jobs/${job.id}/preview`} className="mt-2 inline-block text-sm font-bold text-emerald-800 hover:underline">
              {t("Preview saved listing")}
            </Link>
          ) : null}
          {job && job.status !== "closed" ? (
            <p className="mt-2 text-sm text-slate-500">{t("Already hired")} {job.hiredCount}{job.hiringTarget === null ? "" : ` of ${job.hiringTarget}`}.</p>
          ) : null}
        </header>

        {!job && !error ? <LoadingPanel /> : null}

        {error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
            <p className="font-bold">{t("Unable to open this listing")}</p>
            <p className="mt-2 text-sm">{error}</p>
          </div>
        ) : null}

        {moderation ? (
          <section aria-labelledby="listing-moderation" className="mb-5 space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 id="listing-moderation" className="text-lg font-bold">{moderationLabels[moderation.status]}</h2>
            {moderation.feedback ? <p className="whitespace-pre-wrap text-sm text-slate-700 [overflow-wrap:anywhere]">{moderation.feedback}</p> : null}
            {canSubmitForReview && job?.status !== "closed" ? (
              <p className="text-sm text-slate-700">{t("Update the listing and submit it for a new review. It stays hidden until a moderator approves it.")}</p>
            ) : null}
            {awaitingReview ? (
              <>
                <p className="text-sm text-slate-700">{t("A moderator will review this revision before you can edit it again.")}</p>
                <button type="button" disabled={refreshing} onClick={() => void refreshModeration()} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60">
                  {refreshing ? t("Checking…") : t("Check review status")}
                </button>
                {refreshError ? <p role="alert" className="text-sm text-rose-800">{t("Review status could not be updated. Please try again.")}</p> : null}
              </>
            ) : null}
            {moderation.submittedAt ? (
              <p className="text-sm text-slate-600">{t("Submitted")} <time dateTime={moderation.submittedAt}>{dateFormat.format(new Date(moderation.submittedAt))}</time>
                {moderation.reviewedAt ? <> {t("· Reviewed")} <time dateTime={moderation.reviewedAt}>{dateFormat.format(new Date(moderation.reviewedAt))}</time></> : null}
              </p>
            ) : null}
          </section>
        ) : null}

        {job?.status === "closed" ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
            <p className="font-bold">{t("This job listing is closed")}</p>
            <p className="mt-2 text-sm">{t("Closed listings are retained for history and cannot be edited.")}</p>
          </div>
        ) : null}

        {job && job.status !== "closed" && !awaitingReview ? (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <EmployerJobForm
              submitLabel={canSubmitForReview ? "Save and submit for review" : "Save changes"}
              defaultValues={{
                title: job.title,
                description: job.description,
                location: job.location,
                employmentType: job.employmentType,
                workMode: job.workMode ?? null,
                category: job.category,
                salaryMinimum: job.salary.minimum,
                salaryMaximum: job.salary.maximum,
                hiringTarget: job.hiringTarget,
                applicationDeadline: job.applicationDeadline ?? null,
                screeningQuestions: job.screeningQuestions ?? [],
              }}
              onSubmit={async (values) => {
                if (canSubmitForReview) {
                  setJob(await updateEmployerJob.execute(job.id, { ...values, submitForReview: true }));
                } else {
                  await updateEmployerJob.execute(job.id, values);
                  router.replace("/employer/jobs");
                }
              }}
            />
          </section>
        ) : null}
      </div>
    </main>
  );
}
