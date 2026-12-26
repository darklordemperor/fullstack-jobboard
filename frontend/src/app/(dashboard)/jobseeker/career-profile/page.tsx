"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

import axios from "axios";
import { ProfileSharingForm } from "@/features/applications/presentation/components/ProfileSharingForm";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useEffect, useState, type FormEvent } from "react";
import { careerProfiles } from "@/features/applications/composition/applicationDependencies";
import { emptyCareerProfile, type CareerProfile } from "@/features/applications/domain/entities/CareerProfile";

type PageState = { status: "loading" | "failed" } | { status: "ready"; profile: CareerProfile };
const inputClass = "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const buttonClass = "rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60";

export default function CareerProfilePage() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const userId = useAuthStore((state) => state.user?.id);
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    careerProfiles.get(controller.signal).then((profile) => {
      if (!controller.signal.aborted) setState({ status: "ready", profile: profile ?? emptyCareerProfile });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: "failed" });
    });
    return () => controller.abort();
  }, [attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const skills = String(form.get("skills") ?? "").split("\n").map((skill) => skill.trim()).filter(Boolean);
    const experience = String(form.get("experience") ?? "").trim() || null;
    const portfolioUrl = String(form.get("portfolioUrl") ?? "").trim() || null;
    setNotice(null);
    setSaving(true);
    try {
      const profile = await careerProfiles.save({ skills, experience, portfolioUrl });
      setState({ status: "ready", profile });
      setNotice({ type: "success", message: "Career profile saved." });
    } catch (error) {
      const detail = axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error) ? error.response?.data : undefined;
      const fieldError = detail?.errors && Object.values(detail.errors).flat()[0];
      setNotice({ type: "error", message: fieldError || detail?.message || "Your career profile could not be saved. Try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <h1 className="text-3xl font-bold">{t("Career profile")}</h1>
          <p className="mt-2 text-slate-700">{t("Your career information is private until you choose who can see it. You also decide what to share with each application.")}</p>
        </header>
        {state.status === "loading" ? <LoadingSkeleton label={t("Loading career profile…")} shape="form" count={5} /> : null}
        {state.status === "failed" ? (
          <div className="space-y-3">
            <p role="alert">{t("Your career profile could not be loaded.")}</p>
            <button type="button" className={buttonClass} onClick={() => { setState({ status: "loading" }); setAttempt((value) => value + 1); }}>{t("Try again")}</button>
          </div>
        ) : null}
        {state.status === "ready" ? (
          <form onSubmit={save} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
            {notice ? <p role={notice.type === "error" ? "alert" : "status"} className={notice.type === "error" ? "text-sm font-semibold text-rose-800" : "text-sm font-semibold text-emerald-800"}>{jobSearchText(language, notice.message, "Your career profile could not be saved. Try again.")}</p> : null}
            <label className="block text-sm font-semibold">
              {t("Skills")}
              <textarea name="skills" rows={4} aria-describedby="career-skills-help" defaultValue={state.profile.skills.join("\n")} className={inputClass} />
            </label>
            <p id="career-skills-help" className="text-xs text-slate-600">{t("Enter one skill per line, up to 15.")}</p>
            <label className="block text-sm font-semibold">
              {t("Experience summary")}
              <textarea name="experience" rows={6} maxLength={2500} defaultValue={state.profile.experience ?? ""} className={inputClass} />
            </label>
            <label className="block text-sm font-semibold">
              {t("Portfolio link")}
              <input name="portfolioUrl" type="url" maxLength={500} defaultValue={state.profile.portfolioUrl ?? ""} className={inputClass} />
            </label>
            <button type="submit" disabled={saving} className={buttonClass}>{saving ? t("Saving…") : t("Save career profile")}</button>
          </form>
        ) : null}
        <ProfileSharingForm userId={userId} />
      </div>
    </main>
  );
}
