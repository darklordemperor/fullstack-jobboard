"use client";

import type { ReactNode } from "react";
import type { ResumeDesiredJob, ResumeEducation, ResumeExtra, ResumeJob, ResumeLanguage, ResumeSections, ResumeSkill, ResumeTest } from "@/features/applications/domain/entities/OnlineResume";
import { employmentTypeLabels, formatSalary } from "@/features/jobs/presentation/jobListingPresentation";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { availability, degrees, extraTypes, languageLevels, languageSkills, monthName, provinceName, skillLevels, yearName } from "./resumeLabels";

const longText = "mt-1 whitespace-pre-line text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]";
const quiet = "text-sm text-slate-600 [overflow-wrap:anywhere]";
type EntryActions<Entry> = (entry: Entry) => ReactNode;

function joined(...parts: (string | null | undefined | false)[]) {
  return parts.filter(Boolean).join(" · ");
}

function Entry({ name, actions, children }: { name: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-3 break-inside-avoid">
      <div className="min-w-0">
        <p className="font-semibold [overflow-wrap:anywhere]">{name}</p>
        {children}
      </div>
      {actions}
    </li>
  );
}

export function AboutView({ about }: { about: { goals?: string[]; text?: string | null } }) {
  const t = useJobBoardText();
  return (
    <>
      {about.goals && about.goals.length > 0 && <ul className="list-disc pl-5 text-sm leading-6">{about.goals.map((goal) => <li key={goal}>{t(goal)}</li>)}</ul>}
      {about.text && <p className={longText}>{about.text}</p>}
    </>
  );
}

export function WorkView({ work, actions }: { work: ResumeJob[]; actions?: EntryActions<ResumeJob> }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  return (
    <ul className="space-y-5">
      {work.map((job) => (
        <Entry key={job.id} name={job.position} actions={actions?.(job)}>
          <p className="text-sm [overflow-wrap:anywhere]">{joined(job.company, job.province && provinceName(language, job.province))}</p>
          <p className={quiet}>{joined(`${monthName(language, job.start)} – ${job.end ? monthName(language, job.end) : t("Present")}`, job.employmentType && t(employmentTypeLabels[job.employmentType]), job.field)}</p>
          {job.duties && <p className={longText}>{job.duties}</p>}
          {job.achievements && <p className={longText}><strong>{t("Achievements")}: </strong>{job.achievements}</p>}
        </Entry>
      ))}
    </ul>
  );
}

export function EducationView({ education, actions }: { education: ResumeEducation[]; actions?: EntryActions<ResumeEducation> }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  return (
    <ul className="space-y-5">
      {education.map((item) => (
        <Entry key={item.id} name={item.school} actions={actions?.(item)}>
          <p className="text-sm [overflow-wrap:anywhere]">{joined(t(degrees[item.degree]), item.faculty, item.major)}</p>
          <p className={quiet}>{joined(item.graduationYear !== null && `${t("Graduated")} ${yearName(language, item.graduationYear)}`, item.grade && `${t("Grade average")} ${item.grade}`)}</p>
          {item.activities && <p className={longText}>{item.activities}</p>}
        </Entry>
      ))}
    </ul>
  );
}

export function SkillsView({ skills }: { skills: ResumeSkill[] }) {
  const t = useJobBoardText();
  return (
    <ul className="flex flex-wrap gap-2">
      {skills.map(({ name, level }) => (
        <li key={name} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900 [overflow-wrap:anywhere]">{joined(name, level && t(skillLevels[level]))}</li>
      ))}
    </ul>
  );
}

export function LanguagesView({ languages }: { languages: ResumeLanguage[] }) {
  const t = useJobBoardText();
  return (
    <ul className="space-y-3">
      {languages.map((item) => (
        <Entry key={item.name} name={item.name}>
          <p className={quiet}>{joined(...(Object.keys(languageSkills) as (keyof typeof languageSkills)[]).map((skill) => `${t(languageSkills[skill])}: ${t(languageLevels[item[skill]])}`))}</p>
        </Entry>
      ))}
    </ul>
  );
}

export function TestsView({ tests }: { tests: ResumeTest[] }) {
  return <ul className="space-y-1 text-sm">{tests.map(({ name, score }) => <li key={name} className="[overflow-wrap:anywhere]"><strong>{name}</strong>: {score}</li>)}</ul>;
}

export function ExtrasView({ extras, actions }: { extras: ResumeExtra[]; actions?: EntryActions<ResumeExtra> }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  return (
    <ul className="space-y-5">
      {extras.map((item) => (
        <Entry key={item.id} name={item.name} actions={actions?.(item)}>
          <p className={quiet}>{joined(t(extraTypes[item.type].name), item.role, item.organization, [item.start, item.end].filter((month) => month !== null).map((month) => monthName(language, month)).join(" – "))}</p>
          {item.details && <p className={longText}>{item.details}</p>}
        </Entry>
      ))}
    </ul>
  );
}

export function DesiredJobView({ job }: { job: ResumeDesiredJob }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const { salaryMinimum: from, salaryMaximum: to } = job;
  const amount = (value: number) => formatSalary(value, "THB", language);
  const rows = [
    ["Job field", job.category],
    ["Places", job.locations.map((place) => provinceName(language, place)).join(", ")],
    ["Job types", job.employmentTypes.map((type) => t(employmentTypeLabels[type])).join(", ")],
    // People leaves both amounts out, and only then are they undefined.
    ["Monthly salary", from === undefined ? null : from == null && to == null ? t("Negotiable")
      : from != null && to != null ? `${amount(from)} – ${amount(to)}` : `${t(from != null ? "From" : "Up to")} ${amount((from ?? to)!)}`],
    ["Can start", job.available && t(availability[job.available])],
  ] as const;
  return (
    <dl className="space-y-1 text-sm">
      {rows.map(([name, value]) => value && <div key={name} className="flex flex-wrap gap-x-2"><dt className="font-semibold">{t(name)}:</dt><dd className="[overflow-wrap:anywhere]">{value}</dd></div>)}
    </dl>
  );
}

export function ContactView({ contact }: { contact: { phone?: string; lineId?: string } }) {
  const t = useJobBoardText();
  return (
    <p className="text-sm [overflow-wrap:anywhere]">
      {contact.phone && <span className="mr-5">{t("Phone number")}: <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`} className="font-semibold text-emerald-800 underline">{contact.phone}</a></span>}
      {contact.lineId && <span>LINE ID: {contact.lineId}</span>}
    </p>
  );
}

/** Shows the sections that are there, in the order of a printed resume. */
export function ResumeDetails({ resume, heading: Heading = "h2" }: { resume: ResumeSections; heading?: "h2" | "h3" }) {
  const t = useJobBoardText();
  const { about, work, education, skills, languages, tests, extras, contact, desiredJob } = resume;
  const sections: [string, ReactNode][] = [
    ["Contact", contact && <ContactView contact={contact} />],
    ["About me", about && <AboutView about={about} />],
    ["Work experience", work?.length ? <WorkView work={work} /> : null],
    ["Education", education?.length ? <EducationView education={education} /> : null],
    ["Skills", skills?.length ? <SkillsView skills={skills} /> : null],
    ["Languages", languages?.length ? <LanguagesView languages={languages} /> : null],
    ["Test scores", tests?.length ? <TestsView tests={tests} /> : null],
    ["Certificates, activities, training and awards", extras?.length ? <ExtrasView extras={extras} /> : null],
    ["Desired job", desiredJob && <DesiredJobView job={desiredJob} />],
  ];
  return sections.map(([title, content]) => content && (
    <section key={title}>
      <Heading className="mb-2 break-after-avoid font-bold">{t(title)}</Heading>
      {content}
    </section>
  ));
}
