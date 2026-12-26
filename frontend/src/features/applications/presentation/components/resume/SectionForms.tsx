"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ResumeDesiredJob, ResumeLanguage, ResumeSkill, ResumeTest } from "@/features/applications/domain/entities/OnlineResume";
import { onlineResumes, type ResumeSectionFields } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import type { ThaiProvince } from "@/features/applications/domain/thaiProvinces";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";
import type { EmploymentType } from "@/features/jobs/domain/entities/JobListing";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { ResumeFormProps } from "./EntryForms";
import { dialogButton, ResumeDialog } from "./ResumeDialog";
import { ChoiceField, FieldGroup, inputClass, JobFieldInput, LongTextField, ProvinceField, ProvinceOptions, textOf, TextField } from "./resumeFields";
import { availability, careerGoals, languageLevels, languageSkills, provinceName, skillLevels } from "./resumeLabels";

export function PersonalForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  const { personal } = resume;
  const save = async (form: FormData) => onSaved(await onlineResumes.saveSection("personal", {
    nameTh: textOf(form, "nameTh"), nameEn: textOf(form, "nameEn"), phone: textOf(form, "phone"), lineId: textOf(form, "lineId"),
    province: textOf(form, "province") as ThaiProvince | null, portfolioUrl: textOf(form, "portfolioUrl"),
  }));
  return (
    <ResumeDialog title={t("Personal details")} description={t("Your phone number and LINE ID stay private. You choose whether to send them with each application.")} onClose={onClose} onSave={save}>
      <FieldGroup title="Name and contact" badge="Recommended">
        <TextField label="Full name in Thai" name="nameTh" value={personal.nameTh} maxLength={120} />
        <TextField label="Full name in English" name="nameEn" value={personal.nameEn} maxLength={120} />
        <TextField label="Phone number" name="phone" type="tel" value={personal.phone} maxLength={20} autoComplete="tel" />
        <ProvinceField label="Province where you live" value={personal.province} />
      </FieldGroup>
      <FieldGroup title="More ways to reach you" badge="Optional">
        <TextField label="LINE ID" name="lineId" value={personal.lineId} maxLength={50} />
        <TextField label="Portfolio link" name="portfolioUrl" type="url" value={personal.portfolioUrl} maxLength={500} />
      </FieldGroup>
    </ResumeDialog>
  );
}

const mostGoals = 2;

export function AboutForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  const [chosen, setChosen] = useState(resume.about.goals);
  const [own, setOwn] = useState("");
  const full = chosen.length >= mostGoals;
  const goals = [...careerGoals, ...chosen.filter((goal) => !careerGoals.includes(goal))];
  const add = () => {
    const goal = own.trim();
    if (goal && !full && !chosen.includes(goal)) setChosen([...chosen, goal]);
    setOwn("");
  };
  const save = async (form: FormData) => onSaved(await onlineResumes.saveSection("about", { goals: chosen, text: textOf(form, "text") }));
  return (
    <ResumeDialog title={t("About me")} description={t("Choose up to 2 career goals, or tell your story in your own words.")} onClose={onClose} onSave={save}>
      <fieldset>
        <legend className="font-bold">{t("My career goals")} <span className="text-sm font-normal text-slate-600">({chosen.length}/{mostGoals})</span></legend>
        <ul className="mt-3 space-y-2">
          {goals.map((goal) => (
            <li key={goal}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={chosen.includes(goal)} disabled={full && !chosen.includes(goal)}
                  onChange={(event) => setChosen(event.target.checked ? [...chosen, goal] : chosen.filter((item) => item !== goal))} />
                {t(goal)}
              </label>
            </li>
          ))}
        </ul>
        <AddRow label="Your own goal" value={own} onChange={setOwn} onAdd={add} maxLength={120} disabled={full} />
      </fieldset>
      <LongTextField label="Introduction" name="text" value={resume.about.text} limit={2500} placeholder="What you enjoy, how you work and what you would like to do next." />
    </ResumeDialog>
  );
}

function AddRow({ label, value, onChange, onAdd, maxLength, disabled }: { label: string; value: string; onChange: (value: string) => void; onAdd: () => void; maxLength: number; disabled?: boolean }) {
  const t = useJobBoardText();
  function onKeyDown(event: KeyboardEvent) {
    // Enter adds the item and does not save the whole form. Thai and other input methods also use Enter.
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onAdd();
  }
  return (
    <div className="mt-3 flex items-end gap-2">
      <label className="min-w-0 grow text-sm font-semibold">{t(label)}<input value={value} maxLength={maxLength} disabled={disabled} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} className={inputClass} /></label>
      <button type="button" disabled={disabled || !value.trim()} onClick={onAdd} className={dialogButton}>+ {t("Add")}</button>
    </div>
  );
}

interface ItemsFormProps<Item extends { name: string }> {
  title: string;
  addLabel: string;
  listLabel: string;
  most: number;
  maxLength: number;
  initial: Item[];
  create: (name: string) => Item;
  render: (item: Item, change: (fields: Partial<Item>) => void) => ReactNode;
  save: (items: Item[]) => Promise<unknown>;
  onClose: () => void;
}

function ItemsForm<Item extends { name: string }>({ title, addLabel, listLabel, most, maxLength, initial, create, render, save, onClose }: ItemsFormProps<Item>) {
  const t = useJobBoardText();
  const [items, setItems] = useState(initial);
  const [name, setName] = useState("");
  const listId = useId();
  const withName = () => {
    const text = name.trim();
    const known = items.some((item) => item.name.toLowerCase() === text.toLowerCase());
    return !text || known || items.length >= most ? items : [...items, create(text)];
  };
  const add = () => { setItems(withName()); setName(""); };
  return (
    // A name that was typed but not added yet is saved too.
    <ResumeDialog title={t(title)} onClose={onClose} onSave={() => save(withName())}>
      <AddRow label={addLabel} value={name} onChange={setName} onAdd={add} maxLength={maxLength} disabled={items.length >= most} />
      <section aria-labelledby={listId}>
        <h3 id={listId} className="text-sm font-bold">{t(listLabel)} <span className="font-normal text-slate-600">({items.length}/{most})</span></h3>
        {items.length === 0 && <p className="mt-3 text-sm text-slate-600">{t("Nothing added yet.")}</p>}
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.name} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-3">
                <strong className="min-w-0 text-sm [overflow-wrap:anywhere]">{item.name}</strong>
                <button type="button" aria-label={`${t("Remove")}: ${item.name}`} onClick={() => setItems(items.filter((other) => other !== item))} className="text-sm font-semibold text-rose-800 underline">{t("Remove")}</button>
              </div>
              {render(item, (fields) => setItems(items.map((other) => (other === item ? { ...item, ...fields } : other))))}
            </li>
          ))}
        </ul>
      </section>
    </ResumeDialog>
  );
}

function LevelSelect<Level extends string>({ label, value, levels, onChange, empty }: { label: string; value: Level | null; levels: Record<Level, string>; onChange: (level: Level | null) => void; empty?: string }) {
  const t = useJobBoardText();
  return (
    <select aria-label={label} value={value ?? ""} onChange={(event) => onChange((event.target.value || null) as Level | null)} className={inputClass}>
      {empty && <option value="">{t(empty)}</option>}
      {(Object.keys(levels) as Level[]).map((level) => <option key={level} value={level}>{t(levels[level])}</option>)}
    </select>
  );
}

function useItemsSaver<Section extends "skills" | "languages" | "tests">(section: Section, onSaved: ResumeFormProps["onSaved"]) {
  return async (items: ResumeSectionFields[Section]["items"]) => onSaved(await onlineResumes.saveSection(section, { items } as ResumeSectionFields[Section]));
}

export function SkillsForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  return (
    <ItemsForm<ResumeSkill> title="Skills" addLabel="New skill" listLabel="Skills added" most={15} maxLength={60} initial={resume.skills}
      create={(name) => ({ name, level: null })} save={useItemsSaver("skills", onSaved)} onClose={onClose}
      render={(item, change) => <LevelSelect label={`${t("Level")}: ${item.name}`} value={item.level} levels={skillLevels} empty="No level" onChange={(level) => change({ level })} />} />
  );
}

export function LanguagesForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  return (
    <ItemsForm<ResumeLanguage> title="Languages" addLabel="New language" listLabel="Languages added" most={8} maxLength={60} initial={resume.languages}
      create={(name) => ({ name, listening: "fair", speaking: "fair", reading: "fair", writing: "fair" })} save={useItemsSaver("languages", onSaved)} onClose={onClose}
      render={(item, change) => (
        <div className="mt-2 grid grid-cols-2 gap-3">
          {(Object.keys(languageSkills) as (keyof typeof languageSkills)[]).map((skill) => (
            <div key={skill} className="text-sm">
              <span aria-hidden="true">{t(languageSkills[skill])}</span>
              <LevelSelect label={`${item.name}: ${t(languageSkills[skill])}`} value={item[skill]} levels={languageLevels} onChange={(level) => change({ [skill]: level } as Partial<ResumeLanguage>)} />
            </div>
          ))}
        </div>
      )} />
  );
}

export function TestsForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  return (
    <ItemsForm<ResumeTest> title="Test scores" addLabel="New test, such as TOEIC" listLabel="Tests added" most={10} maxLength={100} initial={resume.tests}
      create={(name) => ({ name, score: "" })} save={useItemsSaver("tests", onSaved)} onClose={onClose}
      render={(item, change) => (
        <label className="mt-2 block text-sm">{t("Score")}<input required maxLength={50} value={item.score} aria-label={`${t("Score")}: ${item.name}`} onChange={(event) => change({ score: event.target.value })} className={inputClass} /></label>
      )} />
  );
}

const mostPlaces = 5;
const amountOf = (form: FormData, name: string) => { const text = textOf(form, name); return text ? Number(text) : null; };

export function DesiredJobForm({ resume, onClose, onSaved }: ResumeFormProps) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const job: Partial<ResumeDesiredJob> = resume.desiredJob ?? {};
  const [places, setPlaces] = useState(job.locations ?? []);
  const [amounts, setAmounts] = useState(job.salaryMinimum != null || job.salaryMaximum != null);
  const save = async (form: FormData) => onSaved(await onlineResumes.saveSection("desiredJob", {
    category: textOf(form, "category"), locations: places, salaryMinimum: amounts ? amountOf(form, "salaryMinimum") : null, salaryMaximum: amounts ? amountOf(form, "salaryMaximum") : null,
    employmentTypes: form.getAll("employmentTypes") as EmploymentType[], available: textOf(form, "available") as ResumeDesiredJob["available"],
  }));
  return (
    <ResumeDialog title={t("Desired job")} description={t("Recommended jobs follow these choices. The salary stays private unless you send it with an application.")} onClose={onClose} onSave={save}>
      <FieldGroup title="The job" badge="Recommended">
        <JobFieldInput label="Job field" name="category" value={job.category} />
        <div>
          <label className="block text-sm font-semibold">
            {t("Places, up to 5")}
            <select value="" disabled={places.length >= mostPlaces} onChange={(event) => setPlaces([...places, event.target.value as ThaiProvince])} className={inputClass}>
              <option value="">{t("Add a province")}</option>
              <ProvinceOptions except={places} />
            </select>
          </label>
          <ul className="mt-2 flex flex-wrap gap-2">
            {places.map((place) => (
              <li key={place}>
                <button type="button" aria-label={`${t("Remove")}: ${provinceName(language, place)}`} onClick={() => setPlaces(places.filter((other) => other !== place))} className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm text-emerald-900">{provinceName(language, place)} ×</button>
              </li>
            ))}
          </ul>
        </div>
        <fieldset className="space-y-2 text-sm">
          <legend className="font-semibold">{t("Monthly salary")}</legend>
          <label className="flex items-center gap-2"><input type="radio" name="salary" checked={!amounts} onChange={() => setAmounts(false)} />{t("Negotiable")}</label>
          <label className="flex items-center gap-2"><input type="radio" name="salary" checked={amounts} onChange={() => setAmounts(true)} />{t("Enter an amount in baht")}</label>
          {amounts && (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="From" name="salaryMinimum" type="number" min={0} max={10_000_000} value={job.salaryMinimum?.toString()} />
              <TextField label="Up to" name="salaryMaximum" type="number" min={0} max={10_000_000} value={job.salaryMaximum?.toString()} />
            </div>
          )}
        </fieldset>
      </FieldGroup>
      <FieldGroup title="More details" badge="Optional">
        <fieldset className="text-sm">
          <legend className="font-semibold">{t("Job types")}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(employmentTypeLabels) as EmploymentType[]).map((type) => (
              <label key={type} className="flex items-center gap-2"><input type="checkbox" name="employmentTypes" value={type} defaultChecked={job.employmentTypes?.includes(type)} />{t(employmentTypeLabels[type])}</label>
            ))}
          </div>
        </fieldset>
        <ChoiceField label="Can start" name="available" value={job.available} options={availability} />
      </FieldGroup>
    </ResumeDialog>
  );
}
