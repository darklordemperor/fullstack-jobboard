"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { RefObject } from "react";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";
import { actionFocus } from "@/features/applications/presentation/actionFocus";

interface ApplicationResumeFieldProps {
  fieldId: string;
  fileInput: RefObject<HTMLInputElement | null>;
  disabled: boolean;
  error: string | null;
  library: SavedResume[];
  savedResumeId: number | null;
  resumeName: string | null | undefined;
  /** The attached file was saved with the draft earlier. */
  isDraftResume: boolean;
  onChooseFile: (file: File | null) => void;
  onChooseSaved: (id: number | null) => void;
  onRemove: () => void;
}

export function ApplicationResumeField({
  fieldId, fileInput, disabled, error, library, savedResumeId, resumeName, isDraftResume, onChooseFile, onChooseSaved, onRemove,
}: ApplicationResumeFieldProps) {
  const language = useJobSearchLanguage();

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <label htmlFor={`${fieldId}-resume`} className="text-sm font-bold text-slate-800">{jobSearchText(language, "Resume PDF")}</label>
      <input
        ref={fileInput}
        id={`${fieldId}-resume`}
        type="file"
        accept=".pdf,application/pdf"
        aria-invalid={Boolean(error)}
        aria-describedby={`${fieldId}-resume-help${error ? ` ${fieldId}-resume-error` : ""}`}
        onChange={(event) => {
          onChooseFile(event.target.files?.[0] ?? null);
        }}
        className="mt-2 block min-h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold file:text-slate-700"
      />
      <span id={`${fieldId}-resume-help`} className="mt-1 block text-xs text-slate-500">{jobSearchText(language, "Optional, PDF only, maximum 5 MB")}</span>
      {error ? <span id={`${fieldId}-resume-error`} className="mt-1 block text-sm text-rose-600">{jobSearchText(language, error, "Check your resume and try again.")}</span> : null}
      {library.length > 0 ? (
        <div className="mt-3">
          <label htmlFor={`${fieldId}-library`} className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Choose a saved resume")}</label>
          <select
            id={`${fieldId}-library`}
            className="mt-2 min-h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            value={savedResumeId ?? ""}
            onChange={(event) => {
              onChooseSaved(event.target.value ? Number(event.target.value) : null);
            }}
          >
            <option value="">{jobSearchText(language, "Choose from your library")}</option>
            {library.map((item) => {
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
          {isDraftResume ? <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{jobSearchText(language, "Saved resume")} · {resumeName}</span> : null}
          <button type="button" className={`font-bold text-rose-800 underline ${actionFocus}`} onClick={onRemove}>{jobSearchText(language, "Remove resume")}</button>
        </div>
      ) : null}
    </fieldset>
  );
}
