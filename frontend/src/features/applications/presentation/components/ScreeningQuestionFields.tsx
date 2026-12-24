"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { actionFocus } from "@/features/applications/presentation/actionFocus";
import type { ScreeningQuestion } from "@/features/jobs/domain/entities/ScreeningQuestion";

interface ScreeningQuestionFieldsProps {
  fieldId: string;
  questions: ScreeningQuestion[];
  answers: (string | null)[];
  onChange: (answers: (string | null)[]) => void;
}

export function ScreeningQuestionFields({ fieldId, questions, answers, onChange }: ScreeningQuestionFieldsProps) {
  const language = useJobSearchLanguage();

  return (
    <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold">{jobSearchText(language, "Answer screening questions")}</legend>
      {questions.map((question, index) => (
        <label key={index} className="block text-sm font-semibold [overflow-wrap:anywhere]">
          {question.prompt} <span className="font-normal text-slate-600">({question.required ? jobSearchText(language, "required") : jobSearchText(language, "optional")})</span>
          <textarea
            id={`${fieldId}-question-${index}`}
            aria-required={question.required}
            rows={3}
            maxLength={1000}
            value={answers[index] ?? ""}
            onChange={(event) => {
              const answer = event.target.value;
              onChange(questions.map((_, answerIndex) => answerIndex === index ? answer : answers[answerIndex] ?? null));
            }}
            className={`mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal ${actionFocus}`}
          />
        </label>
      ))}
    </fieldset>
  );
}
