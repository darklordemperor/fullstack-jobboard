"use client";

import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState } from "react";
import { getAdminDashboard } from "@/features/admin/composition/adminDependencies";
import type { AdminDashboard } from "@/features/admin/domain/entities/AdminDashboard";
import { AdminAuditLogPanel } from "@/features/admin/presentation/components/AdminAuditLogPanel";
import { GrowthChart } from "@/features/admin/presentation/components/AdminDashboardCharts";
import { AdminEmployerClosures } from "@/features/admin/presentation/components/AdminEmployerClosures";
import { AdminMetricCard } from "@/features/admin/presentation/components/AdminMetricCard";
import { AdminRecentActivity } from "@/features/admin/presentation/components/AdminRecentActivity";
import { AdminUserActionDialog, AdminUserDirectory } from "@/features/admin/presentation/components/AdminUserDirectory";
import { AdminUserDistribution } from "@/features/admin/presentation/components/AdminUserDistribution";
import { downloadAdminReport } from "@/features/admin/presentation/downloadAdminReport";
import { useAdminUserDirectory } from "@/features/admin/presentation/hooks/useAdminUserDirectory";

const dateFormatter = (locale: string) => new Intl.DateTimeFormat(locale, {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function LoadingDashboard() {
  const t = useJobBoardText();
  return (
    <div aria-label={t("Loading admin analytics")} className="mx-auto grid max-w-7xl gap-6 motion-safe:animate-pulse" role="status">
      <span className="sr-only">{t("Loading admin analytics…")}</span>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-28 rounded-xl bg-slate-200" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[30rem] rounded-xl bg-slate-200" />
        <div className="h-[30rem] rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const language = useJobSearchLanguage();
  const dates = dateFormatter(language === "th" ? "th-TH" : "en-US");
  const t = useJobBoardText();
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [requestVersion, setRequestVersion] = useState(0);

  const directory = useAdminUserDirectory(requestVersion, () => setRequestVersion((version) => version + 1));

  useEffect(() => {
    let active = true;

    getAdminDashboard.execute()
      .then((result) => {
        if (active) setDashboard(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load admin analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [requestVersion]);

  function retry(): void {
    setError(null);
    setLoading(true);
    directory.showLoading();
    setRequestVersion((version) => version + 1);
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="bg-slate-950 px-5 py-7 text-white sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold text-emerald-300">{t("Admin Analytics")}</p>
            <h1 className="mt-2 text-3xl font-bold">{t("Platform dashboard")}</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">{t("Monitor user growth, published jobs, applications, and hiring outcomes from live platform data.")}</p>
          </div>
          <div className="flex flex-wrap gap-3 self-start lg:self-auto">
            {dashboard ? (
              <button
                type="button"
                onClick={() => downloadAdminReport(dashboard, directory.userDirectory?.items ?? dashboard.latestUsers)}
                className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                {t("Export CSV report")}
              </button>
            ) : null}
            <button
              type="button"
              onClick={retry}
              disabled={loading}
              className="rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? t("Refreshing…") : t("Refresh data")}
            </button>
          </div>
        </div>
      </header>

      <section className="px-5 py-7 sm:px-8 lg:px-10">
        {loading && <LoadingDashboard />}

        {!loading && error && (
          <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-white p-8 text-center shadow-sm" role="alert">
            <p className="text-lg font-bold text-slate-950">{t("Analytics could not be loaded")}</p>
            <p className="mt-2 text-sm text-slate-600">{t(error)}</p>
            <button type="button" onClick={retry} className="mt-5 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800">{t("Try again")}</button>
          </div>
        )}

        {!loading && !error && dashboard && (
          <div className="mx-auto grid max-w-7xl gap-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <AdminMetricCard label={t("Total users")} metric={dashboard.stats.totalUsers} />
              <AdminMetricCard label={t("Employers")} metric={dashboard.stats.totalEmployers} />
              <AdminMetricCard label={t("Jobseekers")} metric={dashboard.stats.totalJobseekers} />
              <AdminMetricCard label={t("Job listings")} metric={dashboard.stats.totalJobListings} />
              <AdminMetricCard label={t("Applications today")} metric={dashboard.stats.applicationsToday} />
              <AdminMetricCard label={t("Hires this month")} metric={dashboard.stats.hiresThisMonth} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="grid gap-6">
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-lg font-bold">{t("Platform growth")}</h2>
                      <p className="mt-1 text-sm text-slate-500">{t("Six-month activity in UTC")}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs font-bold">
                      <span className="text-emerald-700">{t("New users")}</span>
                      <span className="text-blue-700">{t("New jobs")}</span>
                      <span className="text-orange-600">{t("Applications")}</span>
                    </div>
                  </div>
                  <div className="mt-6 h-80">
                    <GrowthChart data={dashboard.growth} />
                  </div>
                </section>

                <AdminUserDirectory directory={directory} latestUsers={dashboard.latestUsers} />
                <AdminEmployerClosures closures={dashboard.employerClosures} />
                <AdminAuditLogPanel refreshVersion={requestVersion} />
              </div>

              <aside className="grid content-start gap-6">
                <AdminUserDistribution counts={dashboard.userDistribution} />
                <AdminRecentActivity items={dashboard.recentActivity} generatedAt={dashboard.generatedAt} />
                <p className="px-1 text-xs text-slate-500">{t("Generated")} {dates.format(new Date(dashboard.generatedAt))} {t("(UTC)")}</p>
              </aside>
            </div>
          </div>
        )}
      </section>

      <AdminUserActionDialog directory={directory} />
    </main>
  );
}
