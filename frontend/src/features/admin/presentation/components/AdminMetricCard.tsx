"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { AdminMetric } from "@/features/admin/domain/entities/AdminDashboard";

const numberFormatter = new Intl.NumberFormat("en-US");

function trendPresentation(changePercent: number | null): {
  className: string;
  label: string;
  direction: "up" | "down" | "flat";
} {
  if (changePercent === null) {
    return { className: "bg-blue-50 text-blue-700", label: "New", direction: "up" };
  }
  if (changePercent > 0) {
    return {
      className: "bg-emerald-50 text-emerald-700",
      label: `+${changePercent}%`,
      direction: "up",
    };
  }
  if (changePercent < 0) {
    return {
      className: "bg-rose-50 text-rose-700",
      label: `${changePercent}%`,
      direction: "down",
    };
  }
  return { className: "bg-slate-100 text-slate-600", label: "0%", direction: "flat" };
}

export function AdminMetricCard({ label, metric }: { label: string; metric: AdminMetric }) {
  const t = useJobBoardText();
  const trend = trendPresentation(metric.changePercent);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="text-2xl font-bold text-slate-950">{numberFormatter.format(metric.value)}</p>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${trend.className}`}>
          {trend.direction === "up" && <span aria-hidden="true">↗</span>}
          {trend.direction === "down" && <span aria-hidden="true">↘</span>}
          {trend.direction === "flat" && <span aria-hidden="true">→</span>}
          {t(trend.label)}
        </span>
      </div>
    </article>
  );
}
