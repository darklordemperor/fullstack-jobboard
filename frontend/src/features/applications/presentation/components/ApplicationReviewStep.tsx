"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { RefObject } from "react";
import type { SubmitJobApplicationInput } from "@/features/applications/application/dto/JobApplicationInput";
import { actionFocus } from "@/features/applications/presentation/actionFocus";
import type { JobApplicationFormValues } from "@/features/applications/presentation/schemas/jobApplicationSchema";
import type { ScreeningQuestion } from "@/features/jobs/domain/entities/ScreeningQuestion";
import { CareerProfileDetails } from "./CareerProfileDetails";
import { ScreeningAnswers } from "./ScreeningAnswers";

export type ApplicationReview = JobApplicationFormValues & Pick<SubmitJobApplicationInput, "careerProfile" | "screeningVersion" | "screeningAnswers">;

interface ApplicationReviewStepProps {
  fieldId: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  review: ApplicationReview;
  resumeName: string | null | undefined;
  questions: ScreeningQuestion[];
  isSubmitting: boolean;
  onEdit: () => void;
}

export function ApplicationReviewStep({ fieldId, headingRef, review, resumeName, questions, isSubmitting, onEdit }: ApplicationReviewStepProps) {
  const language = useJobSearchLanguage();

  return (
    <section aria-labelledby={`${fieldId}-review`} className="space-y-3">
      <h3 ref={headingRef} tabIndex={-1} id={`${fieldId}-review`} className="font-bold">{jobSearchText(language, "Review your application")}</h3>
      <p className="max-h-60 overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-sm [overflow-wrap:anywhere]">{review.coverLetter}</p>
      <p className="text-sm [overflow-wrap:anywhere]"><strong>{jobSearchText(language, "Resume")}</strong> · {resumeName ?? jobSearchText(language, "No file attached")}</p>
      {review.careerProfile ? (
        <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <h4 className="text-sm font-bold">{jobSearchText(language, "Career information to share")}</h4>
          <CareerProfileDetails language={language} profile={review.careerProfile} />
        </div>
      ) : null}
      {review.screeningAnswers && questions.length > 0 ? (
        <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <h4 className="text-sm font-bold">{jobSearchText(language, "Screening answers to submit")}</h4>
          <ScreeningAnswers language={language} responses={questions.map((question, index) => ({ ...question, answer: review.screeningAnswers?.[index] ?? null }))} />
        </div>
      ) : null}
      <button type="submit" disabled={isSubmitting} className={`w-full rounded-md bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 ${actionFocus}`}>
        {isSubmitting ? jobSearchText(language, "Submitting…") : jobSearchText(language, "Submit application")}
      </button>
      <button type="button" disabled={isSubmitting} className={`text-sm font-bold text-emerald-800 underline ${actionFocus}`} onClick={onEdit}>{jobSearchText(language, "Edit application")}</button>
    </section>
  );
}
