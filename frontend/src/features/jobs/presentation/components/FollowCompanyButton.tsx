"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { followedCompanies } from "@/features/jobs/infrastructure/http/LaravelFollowedCompanies";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

/** Also works on public pages, where it is not known whether the visitor is signed in. */
export function FollowCompanyButton({ companyId }: Readonly<{ companyId: number }>) {
  const language = useJobSearchLanguage();
  const router = useRouter();
  const [following, setFollowing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Without this cookie nobody has signed in here, so there is nothing to ask.
    if (!document.cookie.includes("XSRF-TOKEN=")) return;
    let current = true;
    followedCompanies.list().then((companies) => {
      if (current) setFollowing(companies.some(({ id }) => id === companyId));
    }).catch(() => {
      // Guests and employers see the button as "not followed".
    });
    return () => { current = false; };
  }, [companyId]);

  async function toggle() {
    setSaving(true);
    setError("");
    try {
      const companies = await followedCompanies.set(companyId, !following);
      setFollowing(companies.some(({ id }) => id === companyId));
    } catch (reason) {
      const status = axios.isAxiosError(reason) ? reason.response?.status : undefined;
      if (status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/jobs/companies/${companyId}`)}`);
        return;
      }
      setError(status === 403 ? "Only jobseekers can follow companies." : "This change could not be saved. Please try again.");
    }
    setSaving(false);
  }

  return (
    <div className="mt-4">
      <button type="button" aria-pressed={following} disabled={saving} onClick={() => void toggle()}
        className={`min-h-11 rounded-md border px-4 py-2 text-sm font-bold disabled:opacity-60 ${following ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700"}`}>
        {jobSearchText(language, following ? "Following this company" : "Follow this company")}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{jobSearchText(language, error)}</p>}
    </div>
  );
}
