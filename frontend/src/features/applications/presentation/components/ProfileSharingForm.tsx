"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { manageSavedResumes } from "@/features/applications/composition/applicationDependencies";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";
import { sharedProfiles, type ProfileSharing } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const choices = [
  { value: "private", label: "Private", help: "Only you. Employers still see what you send with an application." },
  { value: "employers", label: "Employers only", help: "Every employer account with a verified email address, including your current employer if they use this site." },
  { value: "everyone", label: "All users", help: "Every signed-in account with a verified email address: jobseekers, employers and admins." },
] as const;

export function ProfileSharingForm({ userId }: { userId?: number }) {
  const t = useJobBoardText();
  const [saved, setSaved] = useState<ProfileSharing | null>(null);
  const [choice, setChoice] = useState<ProfileSharing | null>(null);
  const [resumes, setResumes] = useState<SavedResume[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<"" | "saved" | "failed">("");

  useEffect(() => {
    let active = true;
    Promise.all([sharedProfiles.sharing(), manageSavedResumes.list()]).then(([sharing, library]) => {
      if (!active) return;
      setSaved(sharing);
      setChoice(sharing);
      setResumes(library);
    }).catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  function change(next: Partial<ProfileSharing>) {
    setChoice((current) => current && { ...current, ...next });
    setResult("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!choice) return;
    setSaving(true);
    setResult("");
    try {
      const next = await sharedProfiles.share(choice);
      setSaved(next);
      setChoice(next);
      setResult("saved");
    } catch {
      setResult("failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="sharing" aria-labelledby="sharing-title" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
      <h2 id="sharing-title" className="text-xl font-bold">{t("Who can see my profile")}</h2>
      <p className="mt-1 text-sm text-slate-700">{t("Others see your picture and resume. Your email address, phone number, LINE ID and expected salary stay hidden.")}</p>
      {loadFailed && (
        <div className="mt-4 text-sm">
          <p role="alert">{t("Your sharing choice could not be loaded.")}</p>
          <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => { setLoadFailed(false); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
        </div>
      )}
      {choice && (
        <form onSubmit={save} className="mt-4 space-y-5">
          <fieldset className="space-y-3">
            <legend className="sr-only">{t("Who can see my profile")}</legend>
            {choices.map(({ value, label, help }) => (
              <div key={value} className="flex gap-3">
                <input id={`sharing-${value}`} type="radio" name="visibility" value={value} checked={choice.visibility === value}
                  aria-describedby={`sharing-${value}-help`} onChange={() => change({ visibility: value })} className="mt-1 size-4 shrink-0" />
                <div>
                  <label htmlFor={`sharing-${value}`} className="text-sm font-semibold">{t(label)}</label>
                  <p id={`sharing-${value}-help`} className="text-sm text-slate-600">{t(help)}</p>
                </div>
              </div>
            ))}
          </fieldset>
          {choice.visibility !== "private" && (
            <div>
              <label htmlFor="shared-resume" className="block text-sm font-semibold">{t("Resume to share")}</label>
              <select id="shared-resume" value={choice.resumeId ?? ""} aria-describedby="shared-resume-help"
                onChange={(event) => change({ resumeId: event.target.value ? Number(event.target.value) : null })}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">{t("Do not share a resume")}</option>
                {resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.originalName}</option>)}
              </select>
              <p id="shared-resume-help" className="mt-1 text-sm text-slate-600">
                {t("People who can see your profile can download this file. Check it for your phone number, home address or ID number first.")}{" "}
                <Link href="/jobseeker/resumes" className="font-semibold text-emerald-800 underline">{t("Resume library")}</Link>
              </p>
              <p className="mt-3 text-sm text-slate-600">{t("Employers can write to you once per job. The message appears in your notifications.")}</p>
            </div>
          )}
          {result === "saved" && <p role="status" className="text-sm font-semibold text-emerald-800">{t("Your sharing choice was saved.")}</p>}
          {result === "failed" && <p role="alert" className="text-sm font-semibold text-rose-800">{t("Your sharing choice could not be saved. Please try again.")}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={saving} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
              {saving ? t("Saving…") : t("Save who can see it")}
            </button>
            {userId && saved?.visibility !== "private" && (
              <Link href={`/dashboard/people/${userId}`} className="text-sm font-semibold text-emerald-800 underline">{t("See what others see")}</Link>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
