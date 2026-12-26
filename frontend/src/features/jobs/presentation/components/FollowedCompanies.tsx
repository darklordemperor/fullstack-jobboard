"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { followedCompanies, type FollowedCompany } from "@/features/jobs/infrastructure/http/LaravelFollowedCompanies";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function FollowedCompanies() {
  const t = useJobBoardText();
  const [companies, setCompanies] = useState<FollowedCompany[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    followedCompanies.list().then((result) => {
      if (current) setCompanies(result);
    }).catch(() => {
      if (current) setError("The companies you follow could not be loaded.");
    });
    return () => { current = false; };
  }, []);

  async function unfollow(id: number) {
    setSaving(true);
    setError("");
    try {
      setCompanies(await followedCompanies.set(id, false));
    } catch {
      setError("This change could not be saved. Please try again.");
    }
    setSaving(false);
  }

  return (
    <section aria-labelledby="followed-companies" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="followed-companies" className="text-xl font-bold">{t("Companies you follow")}</h2>
      <p className="mt-1 text-sm text-slate-600">{t("You get at most one message a day per company when it publishes new jobs. Emails follow your notification settings.")}</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-800">{t(error)}</p>}
      {companies?.length === 0 && <p className="mt-3 text-sm text-slate-700">{t("You follow no companies yet. Open a company page and choose “Follow this company”.")}</p>}
      {companies && companies.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100">
          {companies.map((company) => (
            <li key={company.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <Link href={`/jobs/companies/${company.id}`} className="font-semibold text-emerald-800 underline [overflow-wrap:anywhere]">{company.name}</Link>
              <button type="button" disabled={saving} aria-label={`${t("Unfollow")} ${company.name}`} onClick={() => void unfollow(company.id)}
                className="min-h-11 rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-60">{t("Unfollow")}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
