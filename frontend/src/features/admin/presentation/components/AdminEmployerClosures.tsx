"use client";

import { employerClosureReasons } from "@/features/auth/domain/employerClosureReasons";
import type { AdminDashboard, AdminClosureMonth } from "@/features/admin/domain/entities/AdminDashboard";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

const labels: Record<string, string> = { ...employerClosureReasons, unspecified: "No reason given" };
const columns = ["Month", "Accounts closed", "Reasons", "Team members", "Average interview score", "Talent pool", "Templates", "Draft jobs"];

export function AdminEmployerClosures({ closures }: Readonly<{ closures: AdminDashboard["employerClosures"] }>) {
  const t = useJobBoardText();
  const locale = useJobSearchLanguage() === "th" ? "th-TH" : "en-US";
  const months = new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  const numbers = new Intl.NumberFormat(locale);
  const reasons = (month: AdminClosureMonth) => Object.entries(month.reasons)
    .sort(([, left], [, right]) => right - left)
    .map(([reason, count]) => `${t(labels[reason] ?? reason)} (${numbers.format(count)})`)
    .join(", ");

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="p-5">
        <h2 className="text-lg font-bold">{t("Closed employer accounts")}</h2>
        <p className="mt-1 text-sm text-slate-500">{t("Totals for the last six months, without names. Closed accounts in all:")} {numbers.format(closures.total)}</p>
      </div>
      {closures.months.length === 0 ? (
        <p className="px-5 pb-8 text-sm font-medium text-slate-500">{t("No employer closed an account in the last six months.")}</p>
      ) : (
        <div className="overflow-x-auto" role="region" aria-label={t("Closed employer accounts by month")} tabIndex={0}>
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>{columns.map((column) => <th key={column} scope="col" className="px-5 py-3">{t(column)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {closures.months.map((month) => (
                <tr key={month.month}>
                  <th scope="row" className="whitespace-nowrap px-5 py-3 font-semibold">{months.format(new Date(`${month.month}-01T00:00:00Z`))}</th>
                  <td className="px-5 py-3">{numbers.format(month.accounts)}</td>
                  <td className="px-5 py-3">{reasons(month)}</td>
                  <td className="px-5 py-3">{numbers.format(month.teamMembers)}</td>
                  <td className="px-5 py-3">{month.averageScore === null ? "–" : `${numbers.format(month.averageScore)} / 5 (${numbers.format(month.feedbackCount)})`}</td>
                  <td className="px-5 py-3">{numbers.format(month.talentPool)}</td>
                  <td className="px-5 py-3">{numbers.format(month.templates)}</td>
                  <td className="px-5 py-3">{numbers.format(month.draftListings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
