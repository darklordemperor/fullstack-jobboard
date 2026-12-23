"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import type { CompanyProfile } from "@/features/jobs/domain/entities/CompanyProfile";
import { LaravelCompanyProfileRepository } from "@/features/jobs/infrastructure/http/LaravelCompanyProfileRepository";

const profiles = new LaravelCompanyProfileRepository();
const fieldClass = "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const buttonClass = "rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60";
type LoadState = { status: "loading" | "error" } | { status: "ready"; profile: CompanyProfile | null };

export default function EmployerCompanyProfilePage() {
  const t = useJobBoardText();
  const needsVerification = useAuthStore((state) => state.user?.emailVerified === false);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reload, setReload] = useState(0);
  const [savedVersion, setSavedVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    profiles.getOwned(controller.signal).then((profile) => {
      if (!controller.signal.aborted) setState({ status: "ready", profile });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: "error" });
    });
    return () => controller.abort();
  }, [reload]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const logo = form.get("logo");
    if (logo instanceof File && logo.size === 0) form.delete("logo");
    setSaving(true);
    setError(null);
    try {
      const profile = await profiles.save(form);
      setState({ status: "ready", profile });
      setSavedVersion((version) => version + 1);
    } catch (reason) {
      const response = axios.isAxiosError<{ message?: string }>(reason) ? reason.response?.data : undefined;
      setError(response?.message ?? "The company profile could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <h1 className="text-3xl font-bold">{t("Company profile")}</h1>
          <p className="mt-2 text-slate-700">{t("Publish your company information alongside your open jobs.")}</p>
        </header>
        {state.status === "loading" ? <LoadingSkeleton label={t("Loading company profile…")} shape="form" count={5} /> : null}
        {state.status === "error" ? (
          <div className="space-y-3">
            <p role="alert">{t("The company profile could not be loaded.")}</p>
            <button type="button" className={buttonClass} onClick={() => { setState({ status: "loading" }); setReload((value) => value + 1); }}>{t("Try again")}</button>
          </div>
        ) : null}
        {state.status === "ready" ? (
          <form key={savedVersion} onSubmit={save} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
            {savedVersion > 0 && !error ? <p role="status" className="font-semibold text-emerald-800">{t("Company profile published.")}</p> : null}
            {error ? <p role="alert" className="rounded-md bg-rose-50 p-3 text-rose-900">{error}</p> : null}
            {needsVerification ? <p className="rounded-md bg-amber-50 p-3 text-amber-950">{t("Verify your account email to publish the profile.")}</p> : null}
            <label className="block text-sm font-semibold">
              {t("Company name")}
              <input name="name" required maxLength={150} defaultValue={state.profile?.name} className={fieldClass} />
            </label>
            <label className="block text-sm font-semibold">
              {t("About the company")}
              <textarea name="description" required maxLength={5000} rows={6} defaultValue={state.profile?.description} className={fieldClass} />
            </label>
            <label className="block text-sm font-semibold">
              {t("Company website")}
              <input type="url" name="website" maxLength={500} defaultValue={state.profile?.website ?? ""} className={fieldClass} />
            </label>
            <div className="space-y-3">
              {state.profile?.logoUrl ? (
                <Image src={`${state.profile.logoUrl}?version=${savedVersion}`} alt={t("Current company logo")} width={80} height={80} unoptimized className="size-20 rounded-lg border border-slate-200 object-contain" />
              ) : null}
              <label className="block text-sm font-semibold">
                {state.profile?.logoUrl ? t("Replace company logo") : t("Company logo")}
                <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" aria-describedby="company-logo-rules" className={fieldClass} />
              </label>
              <p id="company-logo-rules" className="text-sm text-slate-600">{t("PNG, JPEG or WebP. Up to 1 MB and 2048 × 2048 pixels.")}</p>
              {state.profile?.logoUrl ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removeLogo" value="1" className="accent-emerald-700" />
                  {t("Remove the current logo")}
                </label>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={saving || needsVerification} className={buttonClass}>{saving ? t("Saving…") : t("Save and publish")}</button>
              {state.profile ? <Link href={`/jobs/companies/${state.profile.id}`} className="text-sm font-semibold text-emerald-800 underline">{t("View public profile")}</Link> : null}
            </div>
          </form>
        ) : null}
      </div>
    </main>
  );
}
