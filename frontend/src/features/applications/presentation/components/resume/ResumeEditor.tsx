"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import type { OnlineResume, ResumeEducation, ResumeExtra, ResumeJob } from "@/features/applications/domain/entities/OnlineResume";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import type { User } from "@/features/auth/domain/entities/User";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { EducationForm, ExtraForm, WorkForm } from "./EntryForms";
import { PhotoForm } from "./PhotoForm";
import { ProfilePicture } from "./ProfilePicture";
import { AboutView, DesiredJobView, EducationView, ExtrasView, LanguagesView, SkillsView, TestsView, WorkView } from "./ResumeDetails";
import { SectionBadge } from "./resumeFields";
import { provinceName } from "./resumeLabels";
import { AboutForm, DesiredJobForm, LanguagesForm, PersonalForm, SkillsForm, TestsForm } from "./SectionForms";

const sectionForms = { personal: PersonalForm, about: AboutForm, skills: SkillsForm, languages: LanguagesForm, tests: TestsForm, desiredJob: DesiredJobForm };
type Opened =
  | { form: keyof typeof sectionForms | "photo" }
  | { form: "work"; entry?: ResumeJob } | { form: "education"; entry?: ResumeEducation } | { form: "extras"; entry?: ResumeExtra };

function Pencil({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-9 shrink-0 place-items-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Zm11-14 3 3" /></svg>
    </button>
  );
}

function AddButton({ children, onClick }: { children: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="mt-3 text-sm font-bold text-emerald-800 underline-offset-4 hover:underline">+ {children}</button>;
}

function Card({ title, badge, action, children }: { title: string; badge?: "Recommended" | "Optional"; action?: ReactNode; children: ReactNode }) {
  const t = useJobBoardText();
  return (
    <section aria-label={t(title)} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{t(title)} {badge && <SectionBadge>{badge}</SectionBadge>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ResumeEditor({ user }: { user: User | null }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [resume, setResume] = useState<OnlineResume | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    onlineResumes.get(controller.signal).then(setResume, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  if (failed) {
    return (
      <div className="space-y-3">
        <p role="alert">{t("Your resume could not be loaded.")}</p>
        <button type="button" className="font-bold text-emerald-800 underline" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
      </div>
    );
  }
  if (!resume) return <LoadingSkeleton label={t("Loading your resume…")} shape="form" count={5} />;

  const { personal, about, work, education, skills, languages, tests, desiredJob, extras } = resume;
  const accountName = user?.name ?? "";
  const names = language === "th" ? [personal.nameTh, personal.nameEn] : [personal.nameEn, personal.nameTh];
  const [name = accountName, otherName] = names.filter((item) => item !== null);
  const open = (next: Opened) => { setSaved(false); setOpened(next); };
  const close = () => setOpened(null);
  const onSaved = (next: OnlineResume) => { setResume(next); setSaved(true); };
  const pencil = (label: string, next: Opened, subject?: string) => <Pencil label={subject ? `${t(label)}: ${subject}` : t(label)} onClick={() => open(next)} />;
  const empty = (text: string) => <p className="text-sm text-slate-600">{t(text)}</p>;
  const SectionForm = opened && opened.form in sectionForms ? sectionForms[opened.form as keyof typeof sectionForms] : null;

  return (
    <>
      <p role="status" className={saved ? "text-sm font-semibold text-emerald-800" : "sr-only"}>{saved && t("Your resume was saved.")}</p>
      <section aria-label={t("Personal details")} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <button type="button" aria-label={t("Change profile picture")} onClick={() => open({ form: "photo" })} className="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
            <ProfilePicture url={resume.photoUrl} name={name} size={88} />
            <span aria-hidden="true" className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">+</span>
          </button>
          <div className="min-w-0 grow space-y-1 text-sm [overflow-wrap:anywhere]">
            <h2 className="text-xl font-bold">{name}</h2>
            {otherName && <p>{otherName}</p>}
            <p className="text-slate-700">{user?.email}</p>
            {personal.phone && <p>{t("Phone number")}: {personal.phone}</p>}
            {personal.lineId && <p>LINE ID: {personal.lineId}</p>}
            {personal.province && <p>{provinceName(language, personal.province)}</p>}
            {personal.portfolioUrl && <p><a href={personal.portfolioUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-800 underline">{t("Portfolio link")}</a></p>}
          </div>
          {pencil("Edit personal details", { form: "personal" })}
        </div>
      </section>

      <Card title="About me" badge="Recommended" action={pencil("Edit about me", { form: "about" })}>
        {about.goals.length > 0 || about.text ? <AboutView about={about} /> : empty("Tell employers what you enjoy and where you want to go.")}
      </Card>

      <Card title="Work experience" badge="Recommended">
        {work.length > 0 ? <WorkView work={work} actions={(entry) => pencil("Edit work experience", { form: "work", entry }, entry.position)} /> : empty("Add your jobs and internships, the newest first.")}
        <AddButton onClick={() => open({ form: "work" })}>{t("Add work experience")}</AddButton>
      </Card>

      <Card title="Education" badge="Recommended">
        {education.length > 0 && <EducationView education={education} actions={(entry) => pencil("Edit education", { form: "education", entry }, entry.school)} />}
        <AddButton onClick={() => open({ form: "education" })}>{t("Add education")}</AddButton>
      </Card>

      <Card title="Skills" badge="Recommended" action={pencil("Edit skills", { form: "skills" })}>
        {skills.length > 0 ? <SkillsView skills={skills} /> : empty("Skills decide which jobs we recommend and which searches find you.")}
      </Card>

      <Card title="Languages" badge="Optional" action={pencil("Edit languages", { form: "languages" })}>
        {languages.length > 0 ? <LanguagesView languages={languages} /> : empty("Nothing added yet.")}
      </Card>

      <Card title="Test scores" badge="Optional" action={pencil("Edit test scores", { form: "tests" })}>
        {tests.length > 0 ? <TestsView tests={tests} /> : empty("Nothing added yet.")}
      </Card>

      <Card title="Desired job" badge="Recommended" action={pencil("Edit desired job", { form: "desiredJob" })}>
        {desiredJob ? <DesiredJobView job={desiredJob} /> : empty("Say what you are looking for, and matching jobs appear first in your recommendations.")}
      </Card>

      <Card title="Certificates, activities, training and awards" badge="Optional">
        {extras.length > 0 && <ExtrasView extras={extras} actions={(entry) => pencil("Edit", { form: "extras", entry }, entry.name)} />}
        <AddButton onClick={() => open({ form: "extras" })}>{t("Add an entry")}</AddButton>
      </Card>

      <p><Link href="/jobseeker/career-profile/preview" className="inline-block rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">{t("Preview and save as PDF")}</Link></p>

      {SectionForm && <SectionForm resume={resume} onClose={close} onSaved={onSaved} />}
      {opened?.form === "photo" && <PhotoForm resume={resume} name={name} onClose={close} onSaved={onSaved} />}
      {opened?.form === "work" && <WorkForm entry={opened.entry} onClose={close} onSaved={onSaved} />}
      {opened?.form === "education" && <EducationForm entry={opened.entry} onClose={close} onSaved={onSaved} />}
      {opened?.form === "extras" && <ExtraForm entry={opened.entry} onClose={close} onSaved={onSaved} />}
    </>
  );
}
