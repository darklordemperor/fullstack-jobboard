"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { sharedProfiles, type PersonDetails } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { ProfilePicture } from "@/features/applications/presentation/components/resume/ProfilePicture";
import { ResumeDetails } from "@/features/applications/presentation/components/resume/ResumeDetails";
import { provinceName } from "@/features/applications/presentation/components/resume/resumeLabels";
import { WriteToPerson } from "@/features/applications/presentation/components/WriteToPerson";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function PersonProfile({ id }: { id: number }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const viewer = useAuthStore((state) => state.user);
  const [person, setPerson] = useState<PersonDetails | null>(null);
  const [problem, setProblem] = useState<"" | "hidden" | "failed">("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    sharedProfiles.find(id)
      .then((profile) => { if (active) setPerson(profile); })
      .catch((error) => { if (active) setProblem(axios.isAxiosError(error) && error.response?.status === 404 ? "hidden" : "failed"); });
    return () => { active = false; };
  }, [id, attempt]);

  const { nameTh, nameEn } = person?.resume.personal ?? {};
  const otherNames = [nameTh, nameEn].filter((name) => name && name !== person?.name);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-5 py-8 text-slate-950 sm:px-8">
      <Link href="/dashboard/people" className="inline-block text-sm font-semibold text-emerald-800 underline">{t("Back to people")}</Link>
      {problem === "hidden" && <h1 className="text-2xl font-bold">{t("This profile is not shared with you.")}</h1>}
      {problem === "failed" && (
        <div className="text-sm">
          <p role="alert">{t("This profile could not be loaded.")}</p>
          <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => { setProblem(""); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
        </div>
      )}
      {!person && !problem && <LoadingSkeleton label={t("Loading profile…")} shape="form" />}
      {person && (
        <>
          <article className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
            <header className="flex items-center gap-5">
              <ProfilePicture url={person.photoUrl} name={person.name} size={96} />
              <div className="min-w-0 space-y-1 text-sm [overflow-wrap:anywhere]">
                <h1 className="text-3xl font-bold">{person.name}</h1>
                {otherNames.length > 0 && <p>{otherNames.join(" · ")}</p>}
                {person.headline && <p>{person.headline}</p>}
                {person.province && <p className="text-slate-600">{provinceName(language, person.province)}</p>}
              </div>
            </header>
            <ResumeDetails resume={person.resume} />
            {(person.portfolioUrl || person.hasResume) && (
              <p className="flex flex-wrap gap-5 text-sm font-semibold">
                {person.portfolioUrl && <a href={person.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-emerald-800 underline">{t("Portfolio link")}</a>}
                {person.hasResume && <a href={sharedProfiles.resumeUrl(person.id)} className="text-emerald-800 underline">{t("Download resume")}</a>}
              </p>
            )}
          </article>
          {viewer?.role === "employer" && <WriteToPerson id={person.id} />}
          {viewer?.role === "jobseeker" && viewer.id === person.id && (
            <Link href="/jobseeker/career-profile#sharing" className="inline-block text-sm font-semibold text-emerald-800 underline">{t("Change who can see my profile")}</Link>
          )}
        </>
      )}
    </main>
  );
}
