"use client";

import { useEffect, useState } from "react";
import type { AccountActivity } from "@/features/admin/presentation/activityReport";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function AdminAccountActivity({ userId, name, onClose }: Readonly<{ userId: number; name: string; onClose: () => void }>) {
  const t = useJobBoardText();
  const locale = useJobSearchLanguage() === "th" ? "th-TH" : "en-US";
  const [activity, setActivity] = useState<AccountActivity>();
  const [failed, fail] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<{ data: AccountActivity }>(`/api/v1/admin/users/${userId}/activity`, { signal: abort.signal })
      .then((response) => { if (!abort.signal.aborted) setActivity(response.data.data); })
      .catch(() => { if (!abort.signal.aborted) fail(true); });
    return () => abort.abort();
  }, [userId]);

  const day = activity?.lastActiveOn;
  const figures = activity && [
    ["Last active", day ? new Date(day).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" }) : t("Not recorded")],
    ...(activity.jobs === null ? [] : [["Jobs created", activity.jobs.toLocaleString(locale)]]),
    [activity.role === "employer" ? "Applications received" : "Applications sent", activity.applications.toLocaleString(locale)],
  ];

  return (
    <section aria-label={`${t("Account activity")}: ${name}`} className="border-b border-slate-200 bg-slate-50 px-5 py-4 text-sm">
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-bold">{t("Account activity")}: {name}</h3>
        <button type="button" onClick={onClose} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold">{t("Close")}</button>
      </div>
      <div role="status">
        {failed ? t("Could not load analytics") : !figures ? t("Loading…") : (
          <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
            {figures.map(([label, value]) => <div key={label}><dt className="text-slate-600">{t(label)}</dt><dd className="font-semibold">{value}</dd></div>)}
          </dl>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-600">{t("Opening this is written to the audit log. It never shows which jobs a person viewed.")}</p>
    </section>
  );
}
