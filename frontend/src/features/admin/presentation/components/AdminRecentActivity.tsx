"use client";

import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { AdminActivityType, AdminDashboard } from "@/features/admin/domain/entities/AdminDashboard";

function activityClassName(type: AdminActivityType): string {
  const colors: Record<AdminActivityType, string> = {
    user_registered: "bg-emerald-500 shadow-[0_0_0_4px_rgb(209_250_229)]",
    job_published: "bg-blue-500 shadow-[0_0_0_4px_rgb(219_234_254)]",
    application_submitted: "bg-orange-500 shadow-[0_0_0_4px_rgb(255_237_213)]",
    candidate_hired: "bg-violet-500 shadow-[0_0_0_4px_rgb(237_233_254)]",
  };

  return colors[type];
}

function formatRelativeTime(language: string, occurredAt: string, generatedAt: string): string {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.parse(generatedAt) - Date.parse(occurredAt)) / 1000),
  );

  if (language === "th") {
    const relative = new Intl.RelativeTimeFormat("th");
    if (elapsedSeconds < 60) return "เมื่อสักครู่";
    if (elapsedSeconds < 3600) return relative.format(-Math.floor(elapsedSeconds / 60), "minute");
    if (elapsedSeconds < 86400) return relative.format(-Math.floor(elapsedSeconds / 3600), "hour");
    return relative.format(-Math.floor(elapsedSeconds / 86400), "day");
  }
  if (elapsedSeconds < 60) return "Just now";
  if (elapsedSeconds < 3_600) return `${Math.floor(elapsedSeconds / 60)}m ago`;
  if (elapsedSeconds < 86_400) return `${Math.floor(elapsedSeconds / 3_600)}h ago`;
  return `${Math.floor(elapsedSeconds / 86_400)}d ago`;
}

export function AdminRecentActivity({ items, generatedAt }: { items: AdminDashboard["recentActivity"]; generatedAt: string }) {
  const language = useJobSearchLanguage();
  const t = useJobBoardText();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">{t("Recent activity")}</h2>
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm font-medium text-slate-500">{t("No platform activity yet.")}</p>
      ) : (
        <div className="mt-5 space-y-5">
          {items.map((activity, index) => (
            <div key={`${activity.type}-${activity.occurredAt}-${index}`} className="flex gap-3">
              <span className={`mt-1 size-2.5 shrink-0 rounded-full ${activityClassName(activity.type)}`} />
              <div><p className="text-sm font-semibold text-slate-800">{activity.description}</p><p className="mt-1 text-xs font-medium text-slate-500">{formatRelativeTime(language, activity.occurredAt, generatedAt)}</p></div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
