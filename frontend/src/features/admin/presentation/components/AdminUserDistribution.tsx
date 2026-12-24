"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { AdminDashboard } from "@/features/admin/domain/entities/AdminDashboard";
import { DistributionChart, type DistributionEntry } from "./AdminDashboardCharts";

const numberFormatter = new Intl.NumberFormat("en-US");

export function AdminUserDistribution({ counts }: { counts: AdminDashboard["userDistribution"] }) {
  const t = useJobBoardText();
  const distribution: DistributionEntry[] = [
    { name: t("Employers"), value: counts.employers, color: "#2563eb" },
    { name: t("Jobseekers"), value: counts.jobseekers, color: "#10b981" },
  ];
  const totalDistributedUsers = distribution.reduce((total, entry) => total + entry.value, 0);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">{t("User distribution")}</h2>
      <p className="mt-1 text-sm text-slate-500">{t("Employers vs jobseekers")}</p>
      {totalDistributedUsers === 0 ? (
        <p className="py-16 text-center text-sm font-medium text-slate-500">{t("No employer or jobseeker accounts yet.")}</p>
      ) : (
        <>
          <div className="relative mt-6 h-64">
            <DistributionChart data={distribution} />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">
              <div><p className="text-2xl font-bold">{numberFormatter.format(totalDistributedUsers)}</p><p className="text-sm font-semibold text-slate-500">{t("Users")}</p></div>
            </div>
          </div>
          <div className="mt-3 grid gap-3">
            {distribution.map((entry) => (
              <div key={entry.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold text-slate-700"><span className="size-2.5 rounded-full" style={{ backgroundColor: entry.color }} />{entry.name}</span>
                <span className="font-bold">{numberFormatter.format(entry.value)} <span className="font-medium text-slate-500">({Math.round((entry.value / totalDistributedUsers) * 100)}%)</span></span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
