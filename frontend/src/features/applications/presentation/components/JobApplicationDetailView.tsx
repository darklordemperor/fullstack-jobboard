"use client";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { FollowUps } from "@/features/employer/presentation/FollowUps";

import { PrivateFileScanStatus } from "./PrivateFileScanStatus";

import { jobDateTimeFormatter } from "@/infrastructure/localization/jobSearchLanguage";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import type { JobOfferDecision } from "@/features/applications/application/dto/JobApplicationInput";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import { getJobApplicationDetail, getResumeDownloadUrl, respondToJobOffer } from "@/features/applications/composition/applicationDependencies";
import type { JobApplicationDetail } from "@/features/applications/domain/entities/JobApplication";
import { applicationStatusLabels } from "@/features/applications/presentation/applicationHistoryNavigation";
import { CareerProfileDetails } from "@/features/applications/presentation/components/CareerProfileDetails";
import { ApplicationMessages } from "@/features/applications/presentation/components/ApplicationMessages";
import { OnboardingChecklist } from "./OnboardingChecklist";
import { PoolConsent } from "./TalentPool";
import { ExtensionRequest } from "./CandidatePlanning";
import { OfferApprovalPanel } from "./OfferApprovalPanel";
import { InterviewChoicePanel } from "@/features/interviews/presentation/components/InterviewChoicePanel";
import { ScreeningAnswers } from "@/features/applications/presentation/components/ScreeningAnswers";
import { RecruiterNotes } from "@/features/applications/presentation/components/RecruiterNotes";
import { JobApplicationTimeline } from "@/features/applications/presentation/components/JobApplicationTimeline";
import { JobOfferSection } from "@/features/applications/presentation/components/JobOfferSection";
import { SendJobOfferForm } from "@/features/applications/presentation/components/SendJobOfferForm";
import { useJobseekerApplicationsStore } from "@/features/applications/presentation/store/jobseekerApplicationsStore";

const nextActionLabels: Record<JobApplicationDetail["nextAction"]["type"], string> = {
  review_application: "Review the application",
  decide_next_step: "Decide whether to schedule another interview or send an offer",
  confirm_interview: "Confirm interview attendance",
  attend_interview: "Attend the confirmed interview",
  review_reschedule: "Review the proposed interview time",
  record_interview_outcome: "Record the interview outcome",
  review_unconfirmed_interview: "Review the unconfirmed interview",
  respond_to_offer: "Review and respond to the offer",
  none: "Application closed",
};

const actorLabels: Record<JobApplicationDetail["nextAction"]["actor"], string> = {
  jobseeker: "Candidate",
  employer: "Employer",
  both: "Candidate and employer",
  none: "",
};

export function JobApplicationDetailView({ applicationId, viewerRole, candidateBackHref = "/jobseeker/applications" }: {
  applicationId: number;
  viewerRole: "jobseeker" | "employer";
  candidateBackHref?: string;
}) {
  const t = useJobBoardText();
  const dateFormat = jobDateTimeFormatter(useJobSearchLanguage());
  const [detail, setDetail] = useState<JobApplicationDetail | null>(null);
  const [loadError, setLoadError] = useState<{ message: string; retry: boolean } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [group,setGroup]=useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [decision, setDecision] = useState<{ offerId: string; value: JobOfferDecision } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const recordApplication = useJobseekerApplicationsStore((state) => state.recordApplication);
  const isEmployer = viewerRole === "employer";

  useEffect(() => {
    if (notice && !notice.error) noticeRef.current?.focus();
  }, [notice]);

  useEffect(() => {
    let active = true;
    (group ? getJobApplicationDetail.execute(applicationId,page,group) : getJobApplicationDetail.execute(applicationId, page)).then((data) => {
      if (!active) return;
      setDetail(data);
      setLoadError(null);
    }).catch((caught: unknown) => {
      if (!active) return;
      const unavailable = !Number.isSafeInteger(applicationId) || applicationId < 1 ||
        (caught instanceof JobApplicationRequestError && (caught.status === 403 || caught.status === 404));
      setDetail(null);
      setLoadError({ message: unavailable ? "This application is unavailable." : "The application could not be loaded.", retry: !unavailable });
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [applicationId, page, reloadKey,group]);

  const refresh = () => {
    setPage(1);
    setIsLoading(true);
    setReloadKey((key) => key + 1);
  };

  async function saveDecision() {
    if (!decision) return;
    const { offerId, value } = decision;
    setDecision(null);
    setIsSaving(true);
    setNotice(null);
    try {
      recordApplication(await respondToJobOffer.execute(applicationId, offerId, value));
      setNotice({ text: value === "accept" ? "You accepted the job offer." : "You declined the job offer.", error: false });
      refresh();
    } catch (caught) {
      setNotice({ text: caught instanceof JobApplicationRequestError ? caught.message : "Your response could not be saved.", error: true });
      if (caught instanceof JobApplicationRequestError && caught.fieldErrors.offer) refresh();
    } finally {
      setIsSaving(false);
    }
  }

  const application = detail?.application;
  const backHref = isEmployer ? application ? `/employer/jobs/${application.jobListing.id}/applicants` : "/employer/jobs" : candidateBackHref;
  const nextAction = detail?.nextAction;
  const noOpenings = application?.hiringTargetReached && application.status === "shortlisted" && nextAction?.type === "none";
  const interviewAction = nextAction?.type.includes("interview") || nextAction?.type === "review_reschedule";
  const nextActionDateLabel = nextAction?.type === "respond_to_offer" ? "Response deadline"
    : nextAction?.type === "review_reschedule" ? "Proposed time"
      : nextAction?.type === "record_interview_outcome" ? "Interview ended" : "Interview time";

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link href={backHref} className="inline-flex text-sm font-semibold text-emerald-800 hover:underline">
          {t(isEmployer ? "Back to applicants" : "Back to my applications")}
        </Link>
        {notice ? (
          <div role={notice.error ? "alert" : "status"} className={`rounded-lg border p-4 text-sm font-semibold ${notice.error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
            <p ref={noticeRef} tabIndex={notice.error ? undefined : -1}>{t(notice.text)}</p>
          </div>
        ) : null}
        {isLoading ? <LoadingSkeleton label={t("Loading application…")} shape="form" className="rounded-lg bg-white p-5" /> : null}
        {!isLoading && loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <h1 className="text-xl font-bold text-rose-950">{t("Application unavailable")}</h1>
            <p role="alert" className="mt-2 text-sm text-rose-800">{t(loadError.message)}</p>
            {loadError.retry ? <button type="button" onClick={refresh} className="mt-4 rounded-md border border-rose-200 bg-white px-4 py-2 text-sm font-bold text-rose-900">{t("Try again")}</button> : null}
          </div>
        ) : null}

        {!isLoading && detail && application && nextAction ? (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="min-w-0">
                <h1 className="text-2xl font-bold [overflow-wrap:anywhere] sm:text-3xl">{application.jobListing.title}</h1>
                {isEmployer ? <p className="mt-2 text-sm text-slate-600">{application.applicant.name}</p> : null}
                <p className="mt-2 text-sm text-slate-600">{t("Applied")} <time dateTime={application.appliedAt}>{dateFormat.format(new Date(application.appliedAt))}</time></p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-900">{t(applicationStatusLabels[application.status])}</span>
            </header>

            <section aria-labelledby="application-next-step" className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
              <h2 id="application-next-step" className="text-lg font-bold">{t("Next step")}</h2>
              <p className="mt-2 text-sm text-slate-800">
                {nextAction.actor !== "none" ? <strong>{t(actorLabels[nextAction.actor])} · </strong> : null}
                {t(application.status === "hired" ? "Hiring complete" : noOpenings ? "Hiring target reached" : nextActionLabels[nextAction.type])}
              </p>
              {nextAction.relatedAt ? (
                <p className="mt-2 text-sm text-slate-700">
                  {t(nextActionDateLabel)}{" "}<time dateTime={nextAction.relatedAt}>{dateFormat.format(new Date(nextAction.relatedAt))}</time>
                </p>
              ) : null}
              {interviewAction ? (
                <Link href={isEmployer ? "/employer/interviews" : "/jobseeker/interviews"} className="mt-3 inline-flex text-sm font-bold text-emerald-800 underline">{t("Open interview schedule")}</Link>
              ) : null}
              {isEmployer && (nextAction.type === "review_application" || nextAction.type === "decide_next_step") ? (
                <Link href={backHref} className="mt-3 inline-flex text-sm font-bold text-emerald-800 underline">{t("Open applicant pipeline")}</Link>
              ) : null}
            </section>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              {!isEmployer && <label className="block rounded-xl bg-white p-4">{t("Activity type")}{" "}
                <select value={group} onChange={e=>{setIsLoading(true);setPage(1);setGroup(e.target.value)}}>
                  {["","application","interview","offer","message","onboarding"].map(k=><option key={k} value={k}>{t(k?k[0].toUpperCase()+k.slice(1):"All activity")}</option>)}
                </select>
              </label>}
              {!isEmployer&&<PoolConsent key={application.id} id={application.id}/>}
              {application.offer?.status==="pending" && application.offer.expiresAt && <ExtensionRequest key={application.offer.id+application.offer.expiresAt} offer={application.offer.id} employer={isEmployer} refresh={refresh}/>}
              <JobApplicationTimeline applicationId={application.id} candidate={!isEmployer} offer={!!application.offer} onboarding={application.offer?.status==="accepted"} timeline={detail.timeline} onPage={(nextPage) => { setIsLoading(true); setPage(nextPage); }} />
              <ApplicationMessages key={application.id} applicationId={application.id} employerRecipient={isEmployer ? application.applicant.name : undefined} />
              {application.offer?.status === "accepted" && <div id="candidate-onboarding"><OnboardingChecklist applicationId={application.id} role={isEmployer ? "employer" : "jobseeker"} /></div>}
              {isEmployer && application.status === "shortlisted" && <OfferApprovalPanel applicationId={application.id} onChanged={refresh} />}
              {application.status === "shortlisted" && <InterviewChoicePanel applicationId={application.id} employer={isEmployer} />}
              <div className="min-w-0 space-y-5">
                {application.offer || (isEmployer && application.status === "shortlisted") ? (
                  <section id="candidate-offer" aria-label={t("Job offer")} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <JobOfferSection
                      applicationId={application.id}
                      offer={application.offer}
                      hiringTargetReached={application.hiringTargetReached}
                      sendForm={isEmployer && application.status === "shortlisted" ? <SendJobOfferForm applicationId={application.id} onSent={refresh} /> : null}
                      pendingActions={!isEmployer && application.offer ? (
                        <div className="mt-4 flex flex-wrap gap-3">
                          {(["accept", "decline"] as const)
                            .filter((value) => value !== "accept" || !application.hiringTargetReached)
                            .map((value) => (
                            <button key={value} type="button" disabled={isSaving} onClick={() => {
                              if (application.offer) setDecision({ offerId: application.offer.id, value });
                            }} className="rounded-md border border-emerald-200 bg-white px-4 py-2 text-sm font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50">
                              {value === "accept" ? t("Accept offer") : t("Decline offer")}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    />
                  </section>
                ) : null}
                <section aria-labelledby="application-cover-letter" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h2 id="application-cover-letter" className="text-lg font-bold">{t("Cover letter")}</h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">{application.coverLetter}</p>
                  <PrivateFileScanStatus status={application.resume.scanStatus} />
                  {application.resume.available ? <a href={getResumeDownloadUrl.execute(application.id)} className="mt-4 inline-flex text-sm font-bold text-emerald-800 underline">{t("Download submitted resume")}</a> : null}
                </section>
                {application.careerProfile ? (
                  <section aria-labelledby="shared-career-profile" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <h2 id="shared-career-profile" className="text-lg font-bold">{t("Shared career information")}</h2>
                    <CareerProfileDetails profile={application.careerProfile} />
                  </section>
                ) : null}
                {application.screeningResponses?.length ? (
                  <section aria-labelledby="submitted-screening-answers" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <h2 id="submitted-screening-answers" className="text-lg font-bold">{t("Screening answers")}</h2>
                    <ScreeningAnswers responses={application.screeningResponses} />
                  </section>
                ) : null}
                {isEmployer&&<FollowUps key={application.id} application={application.id}/>}
                {isEmployer ? <RecruiterNotes applicationId={application.id} /> : null}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <ConfirmActionDialog
        isOpen={decision !== null}
        title={t(decision?.value === "accept" ? "Accept job offer?" : "Decline job offer?")}
        description={t(decision?.value === "accept" ? "The employer will be notified and open interviews for this application will be cancelled." : "The employer will be notified. The application will stay shortlisted.")}
        confirmLabel={decision?.value === "accept" ? t("Accept offer") : t("Decline offer")}
        cancelLabel={t("Cancel")}
        tone={decision?.value === "accept" ? "primary" : "danger"}
        onCancel={() => setDecision(null)}
        onConfirm={saveDecision}
      />
    </main>
  );
}
