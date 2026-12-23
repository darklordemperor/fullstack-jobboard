"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { EmployerJobRequestError } from "@/features/employer/application/errors/EmployerJobRequestError";
import {
  employerJobSchema,
  type EmployerJobFormValues,
} from "@/features/employer/presentation/schemas/employerJobSchema";

interface EmployerJobFormProps {
  defaultValues?: EmployerJobFormValues;
  submitLabel: string;
  onSubmit: (values: EmployerJobFormValues) => Promise<void>;
}

const emptyValues: EmployerJobFormValues = {
  title: "",
  description: "",
  location: "",
  employmentType: "full_time",
  category: "",
  salaryMinimum: 0,
  salaryMaximum: 0,
  hiringTarget: null,
  applicationDeadline: null,
  screeningQuestions: [],
};

const fieldNames = new Set<keyof EmployerJobFormValues>([
  "title",
  "description",
  "location",
  "employmentType",
  "workMode",
  "category",
  "salaryMinimum",
  "salaryMaximum",
  "hiringTarget",
  "applicationDeadline",
]);

function isFieldName(value: string): value is keyof EmployerJobFormValues {
  return fieldNames.has(value as keyof EmployerJobFormValues);
}

export function EmployerJobForm({
  defaultValues = emptyValues,
  submitLabel,
  onSubmit,
}: EmployerJobFormProps) {
  const t = useJobBoardText();
  const [requestError, setRequestError] = useState<string | null>(null);
  const descriptionId = useId();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmployerJobFormValues>({
    resolver: zodResolver(employerJobSchema),
    defaultValues,
  });
  const questions = useFieldArray({ control, name: "screeningQuestions" });

  const submit = handleSubmit(async (values) => {
    setRequestError(null);

    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof EmployerJobRequestError) {
        Object.entries(error.fieldErrors).forEach(([field, messages]) => {
          if (isFieldName(field) && messages[0]) {
            setError(field, { type: "server", message: messages[0] });
          }
        });
        setRequestError(error.message);
        return;
      }

      setRequestError("The job listing could not be saved. Please try again.");
    }
  });

  const inputClassName =
    "mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100";

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {requestError ? (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {requestError}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="text-sm font-semibold text-slate-800">{t("Job title")}</span>
          <input {...register("title")} className={inputClassName} placeholder={t("Senior Backend Engineer")} />
          {errors.title ? <span className="mt-1 block text-sm text-rose-600">{errors.title.message}</span> : null}
        </label>

        <label>
          <span className="text-sm font-semibold text-slate-800">{t("Location")}</span>
          <input {...register("location")} className={inputClassName} placeholder={t("Bangkok or Remote")} />
          {errors.location ? <span className="mt-1 block text-sm text-rose-600">{errors.location.message}</span> : null}
        </label>

        <label>
          <span className="text-sm font-semibold text-slate-800">{t("Category")}</span>
          <input {...register("category")} className={inputClassName} placeholder={t("IT")} />
          {errors.category ? <span className="mt-1 block text-sm text-rose-600">{errors.category.message}</span> : null}
        </label>

        <label>
          <span className="text-sm font-semibold text-slate-800">{t("Employment type")}</span>
          <select {...register("employmentType")} className={inputClassName}>
            <option value="full_time">{t("Full-time")}</option>
            <option value="part_time">{t("Part-time")}</option>
            <option value="contract">{t("Contract")}</option>
            <option value="internship">{t("Internship")}</option>
            <option value="temporary">{t("Temporary")}</option>
            {defaultValues.employmentType === "remote" && <option value="remote">{t("Legacy remote · type unspecified")}</option>}
          </select>
          {errors.employmentType ? <span className="mt-1 block text-sm text-rose-600">{errors.employmentType.message}</span> : null}
        </label>

        <label>
          <span className="text-sm font-semibold text-slate-800">{t("Work mode")}</span>
          <select {...register("workMode", { setValueAs: value => value || null })} className={inputClassName}>
            <option value="">{t("Unspecified")}</option>
            <option value="onsite">{t("On-site")}</option><option value="hybrid">{t("Hybrid")}</option><option value="remote">{t("Remote")}</option>
          </select>
          {errors.workMode && <span role="alert">{errors.workMode.message}</span>}
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="text-sm font-semibold text-slate-800">{t("Minimum salary")}</span>
            <input
              {...register("salaryMinimum", { valueAsNumber: true })}
              className={inputClassName}
              min="0"
              step="1000"
              type="number"
            />
            {errors.salaryMinimum ? <span className="mt-1 block text-sm text-rose-600">{errors.salaryMinimum.message}</span> : null}
          </label>
          <label>
            <span className="text-sm font-semibold text-slate-800">{t("Maximum salary")}</span>
            <input
              {...register("salaryMaximum", { valueAsNumber: true })}
              className={inputClassName}
              min="0"
              step="1000"
              type="number"
            />
            {errors.salaryMaximum ? <span className="mt-1 block text-sm text-rose-600">{errors.salaryMaximum.message}</span> : null}
          </label>
        </div>

        <label className="sm:col-span-2">
          <span className="text-sm font-semibold text-slate-800">{t("Hiring target")}</span>
          <input
            {...register("hiringTarget", { setValueAs: (value: string | number | null) => value === "" || value === null ? null : Number(value) })}
            className={inputClassName}
            min="1"
            max="4294967295"
            step="1"
            type="number"
            aria-describedby="hiring-target-help"
            aria-invalid={Boolean(errors.hiringTarget)}
          />
          <span id="hiring-target-help" className="mt-1 block text-sm text-slate-500">
            {t("Leave blank for no limit. The listing closes when enough candidates accept an offer.")}
          </span>
          {errors.hiringTarget ? <span role="alert" className="mt-1 block text-sm text-rose-600">{errors.hiringTarget.message}</span> : null}
        </label>

        <div>
          <label htmlFor={`${descriptionId}-deadline`} className="text-sm font-semibold text-slate-800">{t("Application deadline")}</label>
          <input
            {...register("applicationDeadline", { setValueAs: (value: string) => value || null })}
            id={`${descriptionId}-deadline`}
            className={inputClassName}
            type="date"
            aria-describedby={`${descriptionId}-deadline-help`}
            aria-invalid={Boolean(errors.applicationDeadline)}
          />
          <p id={`${descriptionId}-deadline-help`} className="mt-1 text-sm text-slate-600">
            {t("Optional. Applications close at the end of this day in Thailand.")}
          </p>
          {errors.applicationDeadline ? <p role="alert" className="mt-1 text-sm text-rose-600">{errors.applicationDeadline.message}</p> : null}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={descriptionId} className="text-sm font-semibold text-slate-800">{t("Description")}</label>
          <textarea
            {...register("description")}
            id={descriptionId}
            aria-describedby={`${descriptionId}-help${errors.description ? ` ${descriptionId}-error` : ""}`}
            aria-invalid={Boolean(errors.description)}
            className={`${inputClassName} min-h-52 resize-y`}
            placeholder={t("Describe responsibilities, requirements, and the team.")}
          />
          <div className="mt-1 flex justify-between gap-3 text-sm">
            {errors.description ? <span id={`${descriptionId}-error`} className="text-rose-600">{errors.description.message}</span> : null}
            <span id={`${descriptionId}-help`} className="ml-auto text-slate-500">{t("Minimum 50 characters")}</span>
          </div>
        </div>
      </div>

      <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-bold text-slate-800">{t("Screening questions")}</legend>
        {questions.fields.map((question, index) => (
          <div key={question.id} className="space-y-2 rounded-md border border-slate-200 p-3">
            <label className="block text-sm font-semibold">
              {t("Question")} {index + 1}
              <input {...register(`screeningQuestions.${index}.prompt`)} maxLength={250} className={inputClassName} />
            </label>
            {errors.screeningQuestions?.[index]?.prompt ? <p role="alert" className="text-sm text-rose-700">{errors.screeningQuestions[index]?.prompt?.message}</p> : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...register(`screeningQuestions.${index}.required`)} className="accent-emerald-700" />
                {t("Required")}
              </label>
              <button type="button" onClick={() => questions.remove(index)} className="text-sm font-bold text-rose-800 underline" aria-label={`Remove question ${index + 1}`}>{t("Remove")}</button>
            </div>
          </div>
        ))}
        {questions.fields.length < 8 ? (
          <button type="button" onClick={() => questions.append({ prompt: "", required: false })} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-emerald-800">{t("Add screening question")}</button>
        ) : null}
      </fieldset>
      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-emerald-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? t("Saving…") : submitLabel}
      </button>
    </form>
  );
}
