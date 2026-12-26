"use client";

import { useState } from "react";
import type { OnlineResume, ResumeEducation, ResumeExtra, ResumeJob } from "@/features/applications/domain/entities/OnlineResume";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { ResumeDialog } from "./ResumeDialog";
import { ChoiceField, FieldGroup, inputClass, JobFieldInput, LongTextField, MonthField, monthOf, ProvinceField, textOf, TextField } from "./resumeFields";
import { degrees, extraTypes, yearName } from "./resumeLabels";

export interface ResumeFormProps {
  resume: OnlineResume;
  onClose: () => void;
  onSaved: (resume: OnlineResume) => void;
}
type EntryFormProps<Entry> = Omit<ResumeFormProps, "resume"> & { entry?: Entry };

/** A new entry keeps its ID while the window is open, so saving again after a lost reply does not add it twice. */
function useEntryId(entry?: { id: string }) {
  return useState(() => entry?.id ?? newId())[0];
}

/** randomUUID is missing on pages opened over plain HTTP from another device. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function WorkForm({ entry, onClose, onSaved }: EntryFormProps<ResumeJob>) {
  const t = useJobBoardText();
  const id = useEntryId(entry);
  const [current, setCurrent] = useState(entry?.end === null);
  const save = async (form: FormData) => onSaved(await onlineResumes.saveEntry("work", id, {
    position: textOf(form, "position") ?? "", company: textOf(form, "company") ?? "",
    employmentType: textOf(form, "employmentType") as ResumeJob["employmentType"], field: textOf(form, "field"),
    province: textOf(form, "province") as ResumeJob["province"], start: monthOf(form, "start") ?? "", end: current ? null : monthOf(form, "end"),
    duties: textOf(form, "duties"), achievements: textOf(form, "achievements"),
  }));
  return (
    <ResumeDialog title={t(entry ? "Edit work experience" : "Add work experience")} onClose={onClose} onSave={save}
      onRemove={entry && (async () => onSaved(await onlineResumes.removeEntry("work", id)))}>
      <FieldGroup title="Main details" badge="Must be filled in">
        <TextField label="Position" name="position" value={entry?.position} required maxLength={120} />
        <TextField label="Company or organization" name="company" value={entry?.company} required maxLength={150} />
        <MonthField label="Start" name="start" value={entry?.start} required />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={current} onChange={(event) => setCurrent(event.target.checked)} />{t("I still work here")}</label>
        {!current && <MonthField label="End" name="end" value={entry?.end} required />}
      </FieldGroup>
      <FieldGroup title="More details" badge="Recommended">
        <ChoiceField label="Employment type" name="employmentType" value={entry?.employmentType} options={employmentTypeLabels} />
        <JobFieldInput label="Job field" name="field" value={entry?.field} />
        <ProvinceField label="Province" value={entry?.province} />
        <LongTextField label="Duties" name="duties" value={entry?.duties} limit={2000} placeholder="What did you do every week?" />
      </FieldGroup>
      <FieldGroup title="Results" badge="Optional">
        <LongTextField label="Achievements" name="achievements" value={entry?.achievements} limit={2000} placeholder="For example: cut waiting time from three days to one." />
      </FieldGroup>
    </ResumeDialog>
  );
}

export function EducationForm({ entry, onClose, onSaved }: EntryFormProps<ResumeEducation>) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const id = useEntryId(entry);
  const lastYear = new Date().getFullYear() + 10;
  const save = async (form: FormData) => {
    const year = textOf(form, "graduationYear");
    onSaved(await onlineResumes.saveEntry("education", id, {
      degree: textOf(form, "degree") as ResumeEducation["degree"], school: textOf(form, "school") ?? "", faculty: textOf(form, "faculty"),
      major: textOf(form, "major"), grade: textOf(form, "grade"), graduationYear: year ? Number(year) : null, activities: textOf(form, "activities"),
    }));
  };
  return (
    <ResumeDialog title={t(entry ? "Edit education" : "Add education")} onClose={onClose} onSave={save}
      onRemove={entry && (async () => onSaved(await onlineResumes.removeEntry("education", id)))}>
      <FieldGroup title="Main details" badge="Must be filled in">
        <ChoiceField label="Qualification" name="degree" value={entry?.degree} options={degrees} required />
        <TextField label="School or university" name="school" value={entry?.school} required maxLength={150} />
      </FieldGroup>
      <FieldGroup title="More details" badge="Recommended">
        <TextField label="Faculty" name="faculty" value={entry?.faculty} maxLength={150} />
        <TextField label="Major" name="major" value={entry?.major} maxLength={150} />
        <label className="block text-sm font-semibold">
          {t("Year of graduation")}
          <select name="graduationYear" defaultValue={entry?.graduationYear ?? ""} className={inputClass}>
            <option value="">{t("Please choose")}</option>
            {Array.from({ length: lastYear - 1949 }, (_, index) => lastYear - index).map((year) => <option key={year} value={year}>{yearName(language, year)}</option>)}
          </select>
        </label>
        <TextField label="Grade average" name="grade" value={entry?.grade} maxLength={20} inputMode="decimal" />
      </FieldGroup>
      <FieldGroup title="Student life" badge="Optional">
        <LongTextField label="Activities and prizes" name="activities" value={entry?.activities} limit={2000} />
      </FieldGroup>
    </ResumeDialog>
  );
}

/** A new entry starts with the choice of its type, and each type then asks its own questions. */
export function ExtraForm({ entry, onClose, onSaved }: EntryFormProps<ResumeExtra>) {
  const t = useJobBoardText();
  const id = useEntryId(entry);
  const [type, setType] = useState(entry?.type);
  if (type === undefined) {
    return (
      <ResumeDialog key="choice" title={t("What would you like to add?")} onClose={onClose}>
        <ul className="space-y-3">
          {(Object.keys(extraTypes) as ResumeExtra["type"][]).map((option) => (
            <li key={option}>
              <button type="button" onClick={() => setType(option)} className="flex w-full justify-between rounded-md border border-slate-300 px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50">
                {t(extraTypes[option].add)}<span aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      </ResumeDialog>
    );
  }
  const lasts = type === "activity" || type === "training";
  const save = async (form: FormData) => onSaved(await onlineResumes.saveEntry("extras", id, {
    type, name: textOf(form, "name") ?? "", organization: textOf(form, "organization"), role: textOf(form, "role"),
    start: monthOf(form, "start"), end: monthOf(form, "end"), details: textOf(form, "details"),
  }));
  return (
    <ResumeDialog key="fields" title={entry ? `${t("Edit")}: ${t(extraTypes[type].name)}` : t(extraTypes[type].add)} onClose={onClose} onSave={save}
      onRemove={entry && (async () => onSaved(await onlineResumes.removeEntry("extras", id)))}>
      <FieldGroup title="Main details" badge="Must be filled in">
        <TextField label={{ certificate: "Certificate name", activity: "Activity, organization or club", training: "Course name", award: "Award name" }[type]} name="name" value={entry?.name} required maxLength={150} />
      </FieldGroup>
      <FieldGroup title="More details" badge="Optional">
        {type === "activity" ? <TextField label="Your role" name="role" value={entry?.role} maxLength={100} />
          : <TextField label="Given by" name="organization" value={entry?.organization} maxLength={150} />}
        <MonthField label={lasts ? "Start" : "Date received"} name="start" value={entry?.start} />
        {lasts && <MonthField label="End" name="end" value={entry?.end} />}
        <LongTextField label="Tell us more" name="details" value={entry?.details} limit={1000} />
      </FieldGroup>
    </ResumeDialog>
  );
}
