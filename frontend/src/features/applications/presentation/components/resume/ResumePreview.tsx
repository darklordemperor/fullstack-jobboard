"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import type { OnlineResume, ResumeSections } from "@/features/applications/domain/entities/OnlineResume";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import type { User } from "@/features/auth/domain/entities/User";
import { JobSearchLanguageProvider, useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { ProfilePicture } from "./ProfilePicture";
import { ResumeDetails } from "./ResumeDetails";
import { provinceName } from "./resumeLabels";

interface PrintedResumeProps { resume: OnlineResume; user: User | null; withContact: boolean; withDesiredJob: boolean }

function resumeName(resume: OnlineResume, user: User | null, language: string): string {
  return (language === "th" ? resume.personal.nameTh : resume.personal.nameEn) ?? user?.name ?? "";
}

function PrintedResume({ resume, user, withContact, withDesiredJob }: PrintedResumeProps) {
  const language = useJobSearchLanguage();
  const t = useJobBoardText();
  const { personal, about, work, education, skills, languages, tests, extras, desiredJob } = resume;
  const name = resumeName(resume, user, language);
  const sections: ResumeSections = {
    about: about.goals.length > 0 || about.text ? { goals: about.goals, text: about.text ?? undefined } : undefined,
    work, education, skills, languages, tests, extras, desiredJob: withDesiredJob ? desiredJob ?? undefined : undefined,
  };
  return (
    <article lang={language} className="print-document space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
      <header className="flex items-center gap-5 border-b border-slate-200 pb-5">
        {resume.photoUrl && <ProfilePicture url={resume.photoUrl} name={name} size={96} />}
        <div className="min-w-0 space-y-1 text-sm [overflow-wrap:anywhere]">
          <h2 className="text-2xl font-bold">{name}</h2>
          {personal.province && <p>{provinceName(language, personal.province)}</p>}
          {withContact && <p>{[personal.phone && `${t("Phone number")}: ${personal.phone}`, user?.email, personal.lineId && `LINE ID: ${personal.lineId}`].filter(Boolean).join(" · ")}</p>}
          {personal.portfolioUrl && <p>{personal.portfolioUrl}</p>}
        </div>
      </header>
      <ResumeDetails resume={sections} heading="h3" />
    </article>
  );
}

export function ResumePreview({ user }: { user: User | null }) {
  const t = useJobBoardText();
  const pageLanguage = useJobSearchLanguage();
  const [language, setLanguage] = useState(pageLanguage);
  const [withContact, setWithContact] = useState(true);
  const [withDesiredJob, setWithDesiredJob] = useState(false);
  const [resume, setResume] = useState<OnlineResume | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    onlineResumes.get(controller.signal).then(setResume, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  /** Browsers suggest the page title as the file name. */
  function print() {
    if (!resume) return;
    const title = document.title;
    document.title = `${resumeName(resume, user, language)} – ${language === "th" ? "เรซูเม่" : "Resume"}`;
    window.print();
    document.title = title;
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-5 py-8 text-slate-950 sm:px-8">
      <Link href="/jobseeker/career-profile" className="inline-block text-sm font-semibold text-emerald-800 underline">{t("Back to my resume")}</Link>
      <h1 className="text-3xl font-bold">{t("Resume preview")}</h1>
      {failed && (
        <div className="text-sm">
          <p role="alert">{t("Your resume could not be loaded.")}</p>
          <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
        </div>
      )}
      {!resume && !failed && <LoadingSkeleton label={t("Loading your resume…")} shape="form" />}
      {resume && (
        <>
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-sm">
            <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
              <legend className="mb-2 font-semibold">{t("Language of the headings")}</legend>
              {(["th", "en"] as const).map((option) => (
                <label key={option} className="flex items-center gap-2"><input type="radio" name="resume-language" checked={language === option} onChange={() => setLanguage(option)} />{option === "th" ? "ไทย" : "English"}</label>
              ))}
            </fieldset>
            <p className="text-slate-600">{t("Your own words stay as you wrote them.")}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <label className="flex items-center gap-2"><input type="checkbox" checked={withContact} onChange={(event) => setWithContact(event.target.checked)} />{t("Include phone, email and LINE ID")}</label>
              {resume.desiredJob && <label className="flex items-center gap-2"><input type="checkbox" checked={withDesiredJob} onChange={(event) => setWithDesiredJob(event.target.checked)} />{t("Include desired job and salary")}</label>}
            </div>
            <button type="button" onClick={print} className="rounded-md bg-emerald-700 px-5 py-2.5 font-bold text-white hover:bg-emerald-800">{t("Save as PDF")}</button>
            <p className="text-slate-600">{t("The print window opens. Choose “Save as PDF” as the printer.")}</p>
          </div>
          <Suspense fallback={<LoadingSkeleton label={t("Loading your resume…")} shape="form" />}>
            <JobSearchLanguageProvider language={language}>
              <PrintedResume resume={resume} user={user} withContact={withContact} withDesiredJob={withDesiredJob} />
            </JobSearchLanguageProvider>
          </Suspense>
        </>
      )}
    </main>
  );
}
