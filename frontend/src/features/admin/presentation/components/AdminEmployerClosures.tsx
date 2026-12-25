"use client";

import { employerClosureReasons } from "@/features/auth/domain/employerClosureReasons";
import type { AdminDashboard, AdminClosureMonth } from "@/features/admin/domain/entities/AdminDashboard";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

const labels: Record<string, string> = { ...employerClosureReasons, unspecified: "No reason given" };

export function AdminEmployerClosures({ closures }: Readonly<{ closures: AdminDashboard["employerClosures"] }>) {
  const t = useJobBoardText();
  const locale = useJobSearchLanguage() === "th" ? "th-TH" : "en-US";
  const months = new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  const numbers = new Intl.NumberFormat(locale);
  const reasons = (month: AdminClosureMonth) => Object.entries(month.reasons)
    .sort(([, left], [, right]) => right - left)
    .map(([reason, count]) => `${t(labels[reason] ?? reason)} (${numbers.format(count)})`)
    .join(", ");
  const figures = (month: AdminClosureMonth) => [
    ["Accounts closed", numbers.format(month.accounts)],
    ["Team members", numbers.format(month.teamMembers)],
    ["Average interview score", month.averageScore === null ? "–" : `${numbers.format(month.averageScore)} / 5 (${numbers.format(month.feedbackCount)})`],
    ["Talent pool", numbers.format(month.talentPool)],
    ["Templates", numbers.format(month.templates)],
    ["Draft jobs", numbers.format(month.draftListings)],
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="p-5">
        <h2 className="text-lg font-bold">{t("Closed employer accounts")}</h2>
        <p className="mt-1 text-sm text-slate-500">{t("Totals for the last six months, without names. Closed accounts in all:")} {numbers.format(closures.total)}</p>
      </div>
      {closures.months.length === 0 ? (
        <p className="px-5 pb-8 text-sm font-medium text-slate-500">{t("No employer closed an account in the last six months.")}</p>
      ) : (
        <ul aria-label={t("Closed employer accounts by month")} className="divide-y divide-slate-100 border-t border-slate-100">
          {closures.months.map((month) => (
            <li key={month.month} className="p-5">
              <h3 className="font-bold">{months.format(new Date(`${month.month}-01T00:00:00Z`))}</h3>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                {figures(month).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-slate-500">{t(label)}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
                <div className="col-span-full">
                  <dt className="text-slate-500">{t("Reasons")}</dt>
                  <dd className="font-semibold">{reasons(month)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
