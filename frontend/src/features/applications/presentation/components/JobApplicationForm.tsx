"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import type { SubmitJobApplicationInput } from "@/features/applications/application/dto/JobApplicationInput";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import { careerProfiles, manageJobApplicationDraft, manageSavedResumes } from "@/features/applications/composition/applicationDependencies";
import { emptyCareerProfile, hasCareerInformation } from "@/features/applications/domain/entities/CareerProfile";
import type { JobApplicationDraft } from "@/features/applications/domain/entities/JobApplicationDraft";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";
import { toResumeUpload, validateResumeFile } from "@/features/applications/presentation/resumeUpload";
import type { ScreeningQuestion } from "@/features/jobs/domain/entities/ScreeningQuestion";
import { CareerProfileDetails } from "./CareerProfileDetails";
import { CareerProfileSelection } from "./CareerProfileSelection";
import { ScreeningAnswers } from "./ScreeningAnswers";
import {
  jobApplicationSchema,
  type JobApplicationFormValues,
} from "@/features/applications/presentation/schemas/jobApplicationSchema";

interface JobApplicationFormProps {
  jobListingId: number;
  screeningQuestions?: ScreeningQuestion[];
  screeningVersion?: string;
  onRefreshScreening: () => Promise<void>;
  onSubmit: (values: SubmitJobApplicationInput) => Promise<void>;
}

const actionFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const draftConflictMessage = "This draft changed in another tab. Load the latest draft to continue.";
type ApplicationReview = JobApplicationFormValues & Pick<SubmitJobApplicationInput, "careerProfile" | "screeningVersion" | "screeningAnswers">;
type RequestErrorText = { message: string; fallback?: Parameters<typeof jobSearchText>[2] };

function applicationRequestMessage(error: JobApplicationRequestError) {
  if (error.fieldErrors.screeningVersion?.length) {
    return "The screening questions changed. Review the latest questions before submitting.";
  }
  if (error.fieldErrors.savedResumeId?.length) {
    return "The saved resume is no longer available. Choose another file.";
  }
  if (error.status === 401 || error.status === 419) return "Your session has ended. Sign in again to continue.";
  if (error.status === 403) return "Your account cannot submit this application. Check your email verification.";
  if (error.status === 409) return "You already applied or this role is no longer accepting applications.";
  return "Your application could not be submitted. Please try again.";
}

export function JobApplicationForm({
  jobListingId,
  screeningQuestions = [],
  screeningVersion,
  onRefreshScreening,
  onSubmit,
}: JobApplicationFormProps) {
  const language = useJobSearchLanguage();
  const [requestError, setRequestError] = useState<RequestErrorText | null>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeLibrary, setResumeLibrary] = useState<SavedResume[]>([]);
  const [savedResumeId, setSavedResumeId] = useState<number | null>(null);
  const [draft, setDraft] = useState<JobApplicationDraft | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [draftLoadFailed, setDraftLoadFailed] = useState(false);
  const [draftAttempt, setDraftAttempt] = useState(0);
  const [removeSavedResume, setRemoveSavedResume] = useState(false);
  const [draftAction, setDraftAction] = useState<"saving" | "autosaving" | "discarding" | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [autosaveFailed, setAutosaveFailed] = useState(false);
  const [draftConflict, setDraftConflict] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [review, setReview] = useState<ApplicationReview | null>(null);
  const [careerProfile, setCareerProfile] = useState(emptyCareerProfile);
  const [careerProfileLoadFailed, setCareerProfileLoadFailed] = useState(false);
  const [selectedCareer, setSelectedCareer] = useState(emptyCareerProfile);
  const [draftAnswers, setDraftAnswers] = useState<{ version?: string; values: (string | null)[] }>({ values: [] });
  const [needsScreeningRefresh, setNeedsScreeningRefresh] = useState(false);
  const [refreshingScreening, setRefreshingScreening] = useState(false);
  const fieldId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const invalidField = useRef<"coverLetter" | "resume" | "savedResume" | null>(null);
  const {
    control,
    register,
    handleSubmit,
    getValues,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<JobApplicationFormValues>({
    resolver: zodResolver(jobApplicationSchema),
    defaultValues: { coverLetter: "" },
  });
  const coverLetter = useWatch({ control, name: "coverLetter" }).trim();

  useEffect(() => {
    let active = true;
    manageJobApplicationDraft.get(jobListingId).then((result) => {
      if (!active) return;
      setDraft(result);
      setSelectedCareer(result?.careerProfile ?? emptyCareerProfile);
      setDraftAnswers({ version: result?.screeningVersion, values: result?.screeningAnswers ?? [] });
      reset({ coverLetter: result?.coverLetter ?? "" });
      setDraftConflict(false);
      setAutosaveFailed(false);
      setRequestError(null);
    }).catch(() => {
      if (active) setDraftLoadFailed(true);
    }).finally(() => {
      if (active) setLoadingDraft(false);
    });
    return () => { active = false; };
  }, [jobListingId, draftAttempt, reset]);

  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);

  useEffect(() => {
    if (isSubmitting || review || !invalidField.current) return;
    const field = invalidField.current;
    invalidField.current = null;
    if (field === "coverLetter") setFocus("coverLetter");
    else if (field === "resume") fileInput.current?.focus();
    else (document.getElementById(`${fieldId}-library`) ?? fileInput.current)?.focus();
  }, [fieldId, isSubmitting, review, setFocus]);

  useEffect(() => {
    const controller = new AbortController();
    careerProfiles.get(controller.signal).then((profile) => {
      if (!controller.signal.aborted) setCareerProfile(profile ?? emptyCareerProfile);
    }).catch(() => {
      if (!controller.signal.aborted) setCareerProfileLoadFailed(true);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    manageSavedResumes.list().then((items) => {
      if (active) setResumeLibrary(items);
    }).catch(() => {
      if (active) setResumeLibrary([]);
    });
    return () => { active = false; };
  }, []);

  const savedResume = resumeLibrary.find((item) => item.id === savedResumeId);
  const resumeName = resume?.name ?? savedResume?.originalName ?? (removeSavedResume ? null : draft?.resume?.originalName);
  const screeningAnswers = draftAnswers.version === screeningVersion ? draftAnswers.values : [];
  const screeningInput = screeningVersion ? {
    screeningVersion,
    screeningAnswers: screeningQuestions.map((_, index) => screeningAnswers[index]?.trim() || null),
  } : {};
  const answers = screeningInput.screeningAnswers ?? [];
  const savedAnswers = draft?.screeningVersion === screeningVersion ? draft?.screeningAnswers ?? [] : [];
  const answersChanged = answers.some((answer, index) => answer !== (savedAnswers[index] ?? null));
  const careerSnapshot = JSON.stringify(selectedCareer);
  const answerSnapshot = JSON.stringify(answers);
  const draftChanged = coverLetter !== (draft?.coverLetter ?? "").trim()
    || careerSnapshot !== JSON.stringify(draft?.careerProfile ?? emptyCareerProfile)
    || answersChanged || Boolean(resume) || savedResumeId !== null || removeSavedResume;
  const draftStatus = draftAction === "autosaving" || draftAction === "saving"
    ? "Saving draft…"
    : draftChanged && !autosaveFailed && !draftConflict ? "Unsaved changes" : draftNotice;

  async function refreshScreening() {
    setRefreshingScreening(true);
    try {
      await onRefreshScreening();
      setNeedsScreeningRefresh(false);
      setAutosaveFailed(false);
      setReview(null);
      setRequestError(null);
      setDraftNotice("Screening questions refreshed. Review the current questions before submitting.");
    } catch {
      setRequestError({ message: "The questions could not be refreshed. Try again." });
    } finally {
      setRefreshingScreening(false);
    }
  }

  function clearSelectedResume() {
    setResume(null);
    setResumeError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function reloadDraft() {
    clearSelectedResume();
    setSavedResumeId(null);
    setRemoveSavedResume(false);
    setDraftNotice(null);
    setDraftLoadFailed(false);
    setLoadingDraft(true);
    setDraftAttempt((attempt) => attempt + 1);
  }

  function handleDraftConflict(error: unknown) {
    if (!(error instanceof JobApplicationRequestError && error.status === 409 && error.fieldErrors.expectedRevision?.length)) return false;
    setDraftConflict(true);
    setRequestError({ message: draftConflictMessage });
    return true;
  }

  async function saveDraft(automatic = false) {
    if (resumeError || draftConflict || draftAction) return;
    setDraftAction(automatic ? "autosaving" : "saving");
    setRequestError(null);
    setDraftNotice(null);
    try {
      const updated = await manageJobApplicationDraft.save(jobListingId, {
        coverLetter: getValues("coverLetter"),
        expectedRevision: draft?.revision ?? "missing",
        resume: resume ? await toResumeUpload(resume) : undefined,
        removeResume: removeSavedResume && !resume && savedResumeId === null,
        savedResumeId: savedResumeId ?? undefined,
        careerProfile: hasCareerInformation(selectedCareer) ? selectedCareer : undefined,
        ...screeningInput,
      });
      setDraft(updated);
      clearSelectedResume();
      setSavedResumeId(null);
      setRemoveSavedResume(false);
      if (!automatic) reset({ coverLetter: updated.coverLetter });
      setAutosaveFailed(false);
      setDraftNotice("Draft saved.");
    } catch (error) {
      setAutosaveFailed(true);
      if (handleDraftConflict(error)) return;
      if (error instanceof JobApplicationRequestError && error.fieldErrors.screeningVersion?.length) {
        setNeedsScreeningRefresh(true);
      }
      const fallback = error instanceof JobApplicationRequestError && error.fieldErrors.screeningVersion?.length
        ? "The screening questions changed. Review the latest questions before submitting."
        : "The draft could not be saved.";
      setRequestError({ message: error instanceof Error ? error.message : fallback, fallback });
    } finally {
      setDraftAction(null);
    }
  }

  const autosave = useEffectEvent(() => { void saveDraft(true); });
  useEffect(() => {
    if (!draftChanged || loadingDraft || draftLoadFailed || draftAction || draftConflict || autosaveFailed
      || review || isSubmitting || refreshingScreening || needsScreeningRefresh || resumeError || confirmDiscard) return;

    const timer = setTimeout(() => autosave(), 1500);
    return () => clearTimeout(timer);
  }, [draftChanged, coverLetter, careerSnapshot, answerSnapshot, resume, savedResumeId, removeSavedResume,
    loadingDraft, draftLoadFailed, draftAction, draftConflict, autosaveFailed, review, isSubmitting,
    refreshingScreening, needsScreeningRefresh, resumeError, confirmDiscard]);

  async function discardDraft() {
    setConfirmDiscard(false);
    setDraftAction("discarding");
    setRequestError(null);
    setDraftNotice(null);
    try {
      await manageJobApplicationDraft.discard(jobListingId, draft?.revision ?? "missing");
      setDraft(null);
      setSelectedCareer(emptyCareerProfile);
      setDraftAnswers({ values: [] });
      clearSelectedResume();
      setSavedResumeId(null);
      setRemoveSavedResume(false);
      reset({ coverLetter: "" });
      setAutosaveFailed(false);
      setDraftNotice("Draft discarded.");
    } catch (error) {
      if (!handleDraftConflict(error)) setRequestError({ message: "The draft could not be discarded. Try again." });
    } finally {
      setDraftAction(null);
    }
  }

  async function submitApplication(values: JobApplicationFormValues) {
    setRequestError(null);
    if (!review) {
      const firstUnanswered = screeningQuestions.findIndex((question, index) => question.required && !screeningAnswers[index]?.trim());
      if (firstUnanswered >= 0) {
        setRequestError({ message: "Answer all required screening questions before submitting." });
        document.getElementById(`${fieldId}-question-${firstUnanswered}`)?.focus();
        return;
      }
      if (resumeError) {
        invalidField.current = "resume";
        return;
      }
      setReview({
        ...values,
        ...(hasCareerInformation(selectedCareer) ? { careerProfile: selectedCareer } : {}),
        ...screeningInput,
      });
      return;
    }
    try {
      await onSubmit({
        ...review,
        resume: resume ? await toResumeUpload(resume) : undefined,
        draftResumeRevision: !resume && savedResumeId === null && !removeSavedResume && draft?.resume ? draft.revision : undefined,
        savedResumeId: savedResumeId ?? undefined,
      });
    } catch (error) {
      if (error instanceof JobApplicationRequestError) {
        const coverLetterError = error.fieldErrors.coverLetter?.[0];
        const serverResumeError = error.fieldErrors.resume?.[0];
        const missingSavedResume = Boolean(error.fieldErrors.savedResumeId?.length);
        invalidField.current = coverLetterError ? "coverLetter" : serverResumeError ? "resume" : missingSavedResume ? "savedResume" : null;
        if (coverLetterError) {
          setError("coverLetter", { type: "server", message: coverLetterError });
          setReview(null);
        }
        if (serverResumeError) {
          setResumeError(serverResumeError);
          setReview(null);
        }
        if (missingSavedResume) {
          setResumeLibrary((items) => items.filter((item) => item.id !== savedResumeId));
          setSavedResumeId(null);
          setReview(null);
        }
        if (error.fieldErrors.screeningVersion?.length) {
          setNeedsScreeningRefresh(true);
          setReview(null);
        }
        setRequestError({ message: error.message, fallback: applicationRequestMessage(error) });
        return;
      }
      setRequestError({ message: "Your application could not be submitted. Please try again." });
    }
  }

  if (loadingDraft) return <LoadingSkeleton label={jobSearchText(language, "Loading application draft…")} shape="form" />;
  if (draftLoadFailed) return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-rose-800">{jobSearchText(language, "Your application draft could not be loaded.")}</p>
      <button type="button" className="text-sm font-bold text-emerald-800 underline" onClick={reloadDraft}>{jobSearchText(language, "Try again")}</button>
    </div>
  );

  return (
    <>
      <form onSubmit={(event) => void handleSubmit(submitApplication)(event)} className="space-y-4" noValidate>
        {requestError ? (
          <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {jobSearchText(language, requestError.message, requestError.fallback)}
          </div>
        ) : null}
        {draftConflict ? (
          <button type="button" onClick={reloadDraft} className={`text-sm font-bold text-emerald-800 underline ${actionFocus}`}>
            {jobSearchText(language, "Load latest draft and replace local edits")}
          </button>
        ) : null}
        {needsScreeningRefresh ? (
          <button type="button" disabled={refreshingScreening} onClick={() => void refreshScreening()} className={`text-sm font-bold text-emerald-800 underline ${actionFocus}`}>
            {refreshingScreening ? jobSearchText(language, "Refreshing…") : jobSearchText(language, "Refresh screening questions")}
          </button>
        ) : null}

        <fieldset hidden={Boolean(review)} disabled={draftAction === "saving" || draftAction === "discarding" || isSubmitting || refreshingScreening} className="min-w-0 space-y-4">
          {draftStatus ? <p role="status" className="text-sm font-semibold text-emerald-800">{jobSearchText(language, draftStatus)}</p> : null}
          <div>
            <label htmlFor={`${fieldId}-letter`} className="text-sm font-bold text-slate-800">{jobSearchText(language, "Cover letter")}</label>
            <textarea
              {...register("coverLetter")}
              id={`${fieldId}-letter`}
              aria-invalid={Boolean(errors.coverLetter)}
              aria-describedby={`${fieldId}-letter-help${errors.coverLetter ? ` ${fieldId}-letter-error` : ""}`}
              maxLength={5000}
              className="mt-2 min-h-48 w-full resize-y rounded-md border border-slate-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              placeholder={jobSearchText(language, "Explain why your experience fits this role.")}
            />
            <span id={`${fieldId}-letter-help`} className="mt-1 block text-xs text-slate-500">{jobSearchText(language, "50–5,000 characters")}</span>
            {errors.coverLetter ? (
              <span id={`${fieldId}-letter-error`} className="mt-1 block text-sm text-rose-600">{jobSearchText(language, errors.coverLetter.message ?? "", "Check your cover letter and try again.")}</span>
            ) : null}
          </div>

          <fieldset disabled={draftAction === "autosaving"} className="min-w-0">
            <label htmlFor={`${fieldId}-resume`} className="text-sm font-bold text-slate-800">{jobSearchText(language, "Resume PDF")}</label>
            <input
              ref={fileInput}
              id={`${fieldId}-resume`}
              type="file"
              accept=".pdf,application/pdf"
              aria-invalid={Boolean(resumeError)}
              aria-describedby={`${fieldId}-resume-help${resumeError ? ` ${fieldId}-resume-error` : ""}`}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setResume(file);
                setResumeError(file ? validateResumeFile(file) : null);
                if (file) {
                  setRemoveSavedResume(false);
                  setSavedResumeId(null);
                }
              }}
              className="mt-2 block min-h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold file:text-slate-700"
            />
            <span id={`${fieldId}-resume-help`} className="mt-1 block text-xs text-slate-500">{jobSearchText(language, "Optional, PDF only, maximum 5 MB")}</span>
            {resumeError ? <span id={`${fieldId}-resume-error`} className="mt-1 block text-sm text-rose-600">{jobSearchText(language, resumeError, "Check your resume and try again.")}</span> : null}
            {resumeLibrary.length > 0 ? (
              <div className="mt-3">
                <label htmlFor={`${fieldId}-library`} className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Choose a saved resume")}</label>
                <select
                  id={`${fieldId}-library`}
                  className="mt-2 min-h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  value={savedResumeId ?? ""}
                  onChange={(event) => {
                    const id = event.target.value;
                    setSavedResumeId(id ? Number(id) : null);
                    if (id) clearSelectedResume();
                  }}
                >
                  <option value="">{jobSearchText(language, "Choose from your library")}</option>
                  {resumeLibrary.map((item) => {
                    const blocked = item.scanStatus && item.scanStatus !== "legacy" && item.scanStatus !== "clean";
                    return <option key={item.id} value={item.id} disabled={Boolean(blocked)}>
                      {item.originalName}{blocked ? ` · ${jobSearchText(language, "Unavailable for submission")}` : ""}
                    </option>;
                  })}
                </select>
              </div>
            ) : null}
            {resumeName ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {!resume && !savedResume ? <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{jobSearchText(language, "Saved resume")} · {resumeName}</span> : null}
                <button type="button" className={`font-bold text-rose-800 underline ${actionFocus}`} onClick={() => {
                  clearSelectedResume();
                  setSavedResumeId(null);
                  setRemoveSavedResume(Boolean(draft?.resume));
                }}>{jobSearchText(language, "Remove resume")}</button>
              </div>
            ) : null}
          </fieldset>

          {hasCareerInformation(careerProfile) || hasCareerInformation(selectedCareer) ? (
            <CareerProfileSelection language={language} profile={careerProfile} selected={selectedCareer} onChange={setSelectedCareer} />
          ) : null}
          {careerProfileLoadFailed ? <p className="text-xs text-slate-600">{jobSearchText(language, "Your reusable career profile could not be loaded.")}</p> : null}
          {draft?.screeningVersion && draft.screeningVersion !== screeningVersion && draftAnswers.version !== screeningVersion ? (
            <p className="text-sm text-amber-900">{jobSearchText(language, "The screening questions changed after this draft was saved. Review the current questions before submitting.")}</p>
          ) : null}
          {screeningQuestions.length > 0 ? (
            <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-bold">{jobSearchText(language, "Answer screening questions")}</legend>
              {screeningQuestions.map((question, index) => (
                <label key={index} className="block text-sm font-semibold [overflow-wrap:anywhere]">
                  {question.prompt} <span className="font-normal text-slate-600">({question.required ? jobSearchText(language, "required") : jobSearchText(language, "optional")})</span>
                  <textarea
                    id={`${fieldId}-question-${index}`}
                    aria-required={question.required}
                    rows={3}
                    maxLength={1000}
                    value={screeningAnswers[index] ?? ""}
                    onChange={(event) => {
                      const answer = event.target.value;
                      setDraftAnswers({
                        version: screeningVersion,
                        values: screeningQuestions.map((_, answerIndex) => answerIndex === index ? answer : screeningAnswers[answerIndex] ?? null),
                      });
                    }}
                    className={`mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal ${actionFocus}`}
                  />
                </label>
              ))}
            </fieldset>
          ) : null}
          <button type="submit" disabled={needsScreeningRefresh || draftConflict || draftAction !== null} className={`w-full rounded-md bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 ${actionFocus}`}>
            {jobSearchText(language, "Review application")}
          </button>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={Boolean(resumeError) || needsScreeningRefresh || draftConflict || draftAction !== null} onClick={() => void saveDraft()} className={`min-h-11 rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-emerald-800 disabled:opacity-60 ${actionFocus}`}>
              {draftAction === "saving" ? jobSearchText(language, "Saving draft…") : jobSearchText(language, "Save draft")}
            </button>
            {draft ? <button type="button" disabled={draftConflict || draftAction !== null} onClick={() => setConfirmDiscard(true)} className={`font-bold text-rose-800 underline disabled:opacity-60 ${actionFocus}`}>
              {jobSearchText(language, "Discard draft")}
            </button> : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/jobseeker/resumes" className={`inline-block text-xs font-bold text-emerald-800 underline ${actionFocus}`}>{jobSearchText(language, "Manage resume library")}</Link>
            <Link href="/jobseeker/career-profile" className={`inline-block text-xs font-bold text-emerald-800 underline ${actionFocus}`}>{jobSearchText(language, "Manage career profile")}</Link>
          </div>
        </fieldset>

        {review ? (
          <section aria-labelledby={`${fieldId}-review`} className="space-y-3">
            <h3 ref={reviewHeading} tabIndex={-1} id={`${fieldId}-review`} className="font-bold">{jobSearchText(language, "Review your application")}</h3>
            <p className="max-h-60 overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-sm [overflow-wrap:anywhere]">{review.coverLetter}</p>
            <p className="text-sm [overflow-wrap:anywhere]"><strong>{jobSearchText(language, "Resume")}</strong> · {resumeName ?? jobSearchText(language, "No file attached")}</p>
            {review.careerProfile ? (
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-sm font-bold">{jobSearchText(language, "Career information to share")}</h4>
                <CareerProfileDetails language={language} profile={review.careerProfile} />
              </div>
            ) : null}
            {review.screeningAnswers && screeningQuestions.length > 0 ? (
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-sm font-bold">{jobSearchText(language, "Screening answers to submit")}</h4>
                <ScreeningAnswers language={language} responses={screeningQuestions.map((question, index) => ({ ...question, answer: review.screeningAnswers?.[index] ?? null }))} />
              </div>
            ) : null}
            <button type="submit" disabled={isSubmitting} className={`w-full rounded-md bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 ${actionFocus}`}>
              {isSubmitting ? jobSearchText(language, "Submitting…") : jobSearchText(language, "Submit application")}
            </button>
            <button type="button" disabled={isSubmitting} className={`text-sm font-bold text-emerald-800 underline ${actionFocus}`} onClick={() => {
              setRequestError(null);
              setReview(null);
              requestAnimationFrame(() => setFocus("coverLetter"));
            }}>{jobSearchText(language, "Edit application")}</button>
          </section>
        ) : null}
      </form>

      <ConfirmActionDialog
        isOpen={confirmDiscard}
        title={jobSearchText(language, "Discard application draft?")}
        description={jobSearchText(language, "The draft cover letter and its attachments and answers will be removed.")}
        cancelLabel={jobSearchText(language, "Cancel")}
        confirmLabel={jobSearchText(language, "Discard draft")}
        onConfirm={discardDraft}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  );
}
