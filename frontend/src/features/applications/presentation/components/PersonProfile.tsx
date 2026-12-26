"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { sharedProfiles, type SharedProfile } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { WriteToPerson } from "@/features/applications/presentation/components/WriteToPerson";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function PersonProfile({ id }: { id: number }) {
  const t = useJobBoardText();
  const viewer = useAuthStore((state) => state.user);
  const [person, setPerson] = useState<SharedProfile | null>(null);
  const [problem, setProblem] = useState<"" | "hidden" | "failed">("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    sharedProfiles.find(id)
      .then((profile) => { if (active) setPerson(profile); })
      .catch((error) => { if (active) setProblem(axios.isAxiosError(error) && error.response?.status === 404 ? "hidden" : "failed"); });
    return () => { active = false; };
  }, [id, attempt]);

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
            <h1 className="text-3xl font-bold [overflow-wrap:anywhere]">{person.name}</h1>
            {person.skills.length > 0 && (
              <section>
                <h2 className="font-bold">{t("Skills")}</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {person.skills.map((skill) => <li key={skill} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900 [overflow-wrap:anywhere]">{skill}</li>)}
                </ul>
              </section>
            )}
            {person.experience && (
              <section>
                <h2 className="font-bold">{t("Experience summary")}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">{person.experience}</p>
              </section>
            )}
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
