"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { PrivateFileScanStatus } from "@/features/applications/presentation/components/PrivateFileScanStatus";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  getResumeDownloadUrl,
  submitJobApplication,
} from "@/features/applications/composition/applicationDependencies";
import {
  APPLICATION_HISTORY_PATH,
  applicationHistoryHref,
  applicationStatusLabels,
  readApplicationHistoryFilters,
} from "@/features/applications/presentation/applicationHistoryNavigation";
import { JobApplicationForm } from "@/features/applications/presentation/components/JobApplicationForm";
import { useJobseekerApplicationsStore } from "@/features/applications/presentation/store/jobseekerApplicationsStore";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import {recordView} from "@/features/jobs/presentation/components/RecentViews";
import { getJobListing, listSimilarJobs } from "@/features/jobs/composition/jobDependencies";
import type { JobListing, JobListingDetails } from "@/features/jobs/domain/entities/JobListing";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";
import { SimilarJobs } from "@/features/jobs/presentation/components/SimilarJobs";
import { ShareJobButton } from "@/features/jobs/presentation/components/ShareJobButton";
import { ReportJobListingForm } from "@/features/jobs/presentation/components/ReportJobListingForm";
import { useSavedJobsStore } from "@/features/jobs/presentation/store/savedJobsStore";
import { readApplicationCampaign } from "@/features/jobs/presentation/applicationCampaign";
import { CampaignEvent } from "@/features/jobs/presentation/components/CampaignEvent";

export default function JobListingDetailsPage() {
  const language = useJobSearchLanguage();
  return (
    <Suspense fallback={<LoadingSkeleton label={jobSearchText(language, "Loading job details…")} shape="form" className="p-8" />}>
      <JobListingDetails />
    </Suspense>
  );
}

function JobListingDetails() {
  const language = useJobSearchLanguage();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const campaign = readApplicationCampaign(searchParams.get("campaign"));
  const source = campaign ? `campaign:${campaign}` : searchParams.get("source") === "search" ? "search" : undefined;
  const fromApplications = searchParams.get("from") === "applications";
  const historyHref = fromApplications
    ? applicationHistoryHref(readApplicationHistoryFilters(searchParams))
    : APPLICATION_HISTORY_PATH;
  const jobListingId = Number(params.id);
  const [jobListing, setJobListing] = useState<JobListingDetails | null>(null);
  const [similarJobs, setSimilarJobs] = useState<JobListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasSubmittedApplication, setHasSubmittedApplication] = useState(false);
  const submissionMessageRef = useRef<HTMLParagraphElement>(null);
  const requiresEmailVerification = useAuthStore((state) => state.user?.emailVerified === false);
  const savedJobIds = useSavedJobsStore((state) => state.savedJobIds);
  const pendingJobIds = useSavedJobsStore((state) => state.pendingJobIds);
  const loadSavedJobs = useSavedJobsStore((state) => state.loadSavedJobs);
  const toggleSavedJob = useSavedJobsStore((state) => state.toggleSavedJob);
  const existingApplication = useJobseekerApplicationsStore(
    (state) => state.applicationsByJobId[jobListingId] ?? null,
  );
  const loadApplicationForJob = useJobseekerApplicationsStore(
    (state) => state.loadApplicationForJob,
  );
  const recordApplication = useJobseekerApplicationsStore(
    (state) => state.recordApplication,
  );

  useEffect(() => {
    void loadSavedJobs();
  }, [loadSavedJobs]);

  useEffect(() => {
    if (hasSubmittedApplication) submissionMessageRef.current?.focus();
  }, [hasSubmittedApplication]);

  useEffect(() => {
    void loadApplicationForJob(jobListingId);
  }, [jobListingId, loadApplicationForJob]);

  useEffect(() => {
    let isCurrentRequest = true;

    getJobListing
      .execute(jobListingId)
      .then((response) => {
        if (isCurrentRequest) {
          setJobListing(response);
          void recordView(response.id);
          void listSimilarJobs.execute(response.id).then((jobs) => {
            if (isCurrentRequest) setSimilarJobs(jobs);
          });
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setError("This job listing is unavailable or is no longer published.");
        }
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [jobListingId]);

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <Link
          href={fromApplications ? historyHref : "/jobseeker/browse"}
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <span aria-hidden="true">←</span>
          {fromApplications ? jobSearchText(language, "Back to my applications") : jobSearchText(language, "Back to job search")}
        </Link>

        {isLoading ? (
          <LoadingSkeleton label={jobSearchText(language, "Loading job details…")} shape="cards" count={1} className="mt-6" />
        ) : error || !jobListing ? (
          <section className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-10 text-center">
            <h1 className="text-2xl font-bold text-rose-950">{jobSearchText(language, "Job listing unavailable")}</h1>
            <p className="mt-3 text-sm text-rose-700">{error && jobSearchText(language, error)}</p>
            <Link
              href="/jobseeker/browse"
              className="mt-6 inline-flex rounded-md bg-rose-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-800"
            >
              {jobSearchText(language, "Browse available roles")}
            </Link>
          </section>
        ) : (
          <>
          <JobListingDetailsPanel
            language={language}
            jobListing={jobListing}
            report={<ReportJobListingForm key={jobListing.id} listingId={jobListing.id} />}
            share={<ShareJobButton key={jobListing.id} listingId={jobListing.id} title={jobListing.title} />}
            bookmark={
              <button
                type="button"
                disabled={pendingJobIds.includes(jobListing.id)}
                aria-pressed={savedJobIds.includes(jobListing.id)}
                onClick={() => void toggleSavedJob(jobListing.id)}
                className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 ${
                  savedJobIds.includes(jobListing.id)
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-emerald-700"
                }`}
              >
                {savedJobIds.includes(jobListing.id) ? jobSearchText(language, "Saved job") : jobSearchText(language, "Save job")}
              </button>
            }
          >
            {hasSubmittedApplication || existingApplication ? (
              <div
                role="status"
                className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p ref={submissionMessageRef} tabIndex={hasSubmittedApplication ? -1 : undefined} className="font-bold">
                    {hasSubmittedApplication
                      ? jobSearchText(language, "Application submitted")
                      : jobSearchText(language, "Application on file")}
                  </p>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                    {existingApplication
                      ? jobSearchText(language, applicationStatusLabels[existingApplication.status])
                      : jobSearchText(language, "Submitted")}
                  </span>
                </div>
                <p className="text-sm text-emerald-800">
                  {hasSubmittedApplication
                    ? jobSearchText(language, "The employer can now review your cover letter.")
                    : jobSearchText(language, "You have already applied to this role. Track updates or manage your application from your candidate history.")}
                </p>
                <div className="flex flex-col gap-2 pt-1 text-xs font-bold">
                  <Link
                    href={historyHref}
                    className="text-emerald-800 underline hover:text-emerald-950"
                  >
                    {jobSearchText(language, "View in my applications →")}
                  </Link>
                  {existingApplication?.resume.available && (
                    <a
                      href={getResumeDownloadUrl.execute(existingApplication.id)}
                      className="text-slate-700 underline hover:text-slate-950"
                    >
                      {jobSearchText(language, "Download submitted resume")}
                    </a>
                  )}
                  <PrivateFileScanStatus status={existingApplication?.resume.scanStatus} />
                </div>
              </div>
            ) : requiresEmailVerification ? (
              <div>
                <h2 className="text-lg font-bold">{jobSearchText(language, "Verify your email to apply")}</h2>
                <p className="mt-1 text-sm text-slate-600">{jobSearchText(language, "Open the verification link, then check your status to continue.")}</p>
              </div>
            ) : (
              <>
                <h2 className="text-lg font-bold text-slate-950">{jobSearchText(language, "Apply for this role")}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  {jobSearchText(language, "Introduce your relevant experience and interest in the position.")}
                </p>
                <div className="mt-4">
                  {campaign && <CampaignEvent listing={jobListing.id} campaign={campaign} event="started" />}
                  <JobApplicationForm
                    key={jobListing.id}
                    jobListingId={jobListing.id}
                    screeningQuestions={jobListing.screeningQuestions}
                    screeningVersion={jobListing.screeningVersion}
                    onRefreshScreening={async () => setJobListing(await getJobListing.execute(jobListing.id))}
                    onSubmit={async (values) => {
                      const created = await submitJobApplication.execute(
                        jobListing.id,
                        { ...values, source },
                      );
                      recordApplication(created);
                      setHasSubmittedApplication(true);
                    }}
                  />
                </div>
              </>
            )}
          </JobListingDetailsPanel>
          <SimilarJobs jobs={similarJobs} path="/jobseeker/browse" language={language} />
          </>
        )}
      </div>
    </main>
  );
}
