"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { sharedProfiles, type PeoplePage } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { ProfilePicture } from "@/features/applications/presentation/components/resume/ProfilePicture";
import { provinceName } from "@/features/applications/presentation/components/resume/resumeLabels";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

function peopleHref(search: string, page = 1): string {
  const query = new URLSearchParams({ ...(search && { search }), ...(page > 1 && { page: String(page) }) }).toString();
  return `/dashboard/people${query && `?${query}`}`;
}

/** The page gives this a new key for each search, so it starts empty every time. */
export function PeopleDirectory({ search, page }: { search: string; page: number }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const router = useRouter();
  const [result, setResult] = useState<PeoplePage | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    sharedProfiles.list(search, page)
      .then((people) => { if (active) setResult(people); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [search, page, attempt]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(peopleHref(String(new FormData(event.currentTarget).get("search")).trim()));
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-5 py-8 text-slate-950 sm:px-8">
      <header>
        <h1 className="text-3xl font-bold">{t("People")}</h1>
        <p className="mt-2 text-slate-700">{t("Jobseekers who chose to share their career profile with you.")}</p>
      </header>
      <form role="search" onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 grow text-sm font-semibold">
          {t("Name, skill or experience")}
          <input name="search" type="search" defaultValue={search} maxLength={100} className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm" />
        </label>
        <button type="submit" className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">{t("Search")}</button>
      </form>
      {failed ? (
        <div className="text-sm">
          <p role="alert">{t("People could not be loaded.")}</p>
          <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
        </div>
      ) : result === null ? <LoadingSkeleton label={t("Loading people…")} shape="rows" /> : (
        <>
          {result.items.length === 0 && (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
              {search ? t("Nobody who shares a profile matches this search.") : t("Nobody shares a profile with you yet.")}
            </p>
          )}
          <ul className="space-y-3">
            {result.items.map((person) => (
              <li key={person.id} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5">
                <ProfilePicture url={person.photoUrl} name={person.name} />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold [overflow-wrap:anywhere]">
                    <Link href={`/dashboard/people/${person.id}`} className="text-emerald-800 underline">{person.name}</Link>
                  </h2>
                  {(person.headline || person.province) && <p className="text-sm text-slate-700 [overflow-wrap:anywhere]">{[person.headline, person.province && provinceName(language, person.province)].filter(Boolean).join(" · ")}</p>}
                  {person.skills.length > 0 && <p className="mt-1 text-sm font-semibold text-slate-800 [overflow-wrap:anywhere]">{person.skills.join(" · ")}</p>}
                  {/* The text repeats the job that the line above already names. */}
                  {!person.headline && person.experience && <p className="mt-2 line-clamp-2 text-sm text-slate-700 [overflow-wrap:anywhere]">{person.experience}</p>}
                  {person.hasResume && <p className="mt-2 text-sm text-slate-600">{t("Resume available")}</p>}
                </div>
              </li>
            ))}
          </ul>
          {result.lastPage > 1 && (
            <nav aria-label={t("Pages of people")} className="flex items-center gap-4 text-sm font-semibold">
              {page > 1 && <Link href={peopleHref(search, page - 1)} className="text-emerald-800 underline">{t("Previous")}</Link>}
              <span>{page} / {result.lastPage}</span>
              {page < result.lastPage && <Link href={peopleHref(search, page + 1)} className="text-emerald-800 underline">{t("Next")}</Link>}
            </nav>
          )}
        </>
      )}
    </main>
  );
}
