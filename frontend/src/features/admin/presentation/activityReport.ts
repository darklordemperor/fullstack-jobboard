import { cell } from "@/features/employer/presentation/recruitmentReport";
import type { operations } from "@/infrastructure/http/generated/openapi";

export type ActivityReport = operations["getPlatformActivity"]["responses"][200]["content"]["application/json"]["data"];
export type AccountActivity = operations["getAccountActivity"]["responses"][200]["content"]["application/json"]["data"];
export type ActivityRole = "jobseeker" | "employer";

export const activityMetrics = {
  jobseeker: {
    signUps: "Sign-ups", active: "Active accounts", jobViews: "Job views", savedJobs: "Saved jobs", applications: "Applications",
  },
  employer: {
    signUps: "Sign-ups", active: "Active accounts", publishedJobs: "Published jobs", firstReplies: "First replies",
    interviews: "Interviews arranged", offers: "Offers sent", hires: "Hires",
  },
} as const;

export interface ActivityColumn { from: string; to: string; value: number }

/** A year of single days is too narrow to read, so longer periods are shown per week. */
const MAX_COLUMNS = 92;

export function activityValue(row: ActivityReport["days"][number] | ActivityReport["totals"], role: ActivityRole, metric: string): number | null {
  return (row[role] as Record<string, number | null>)[metric] ?? null;
}

export function activityColumns(report: ActivityReport, role: ActivityRole, metric: string): ActivityColumn[] {
  const size = report.days.length > MAX_COLUMNS ? 7 : 1;
  const columns: ActivityColumn[] = [];
  for (let start = 0; start < report.days.length; start += size) {
    const days = report.days.slice(start, start + size);
    const sum = days.reduce((total, day) => total + (activityValue(day, role, metric) ?? 0), 0);
    // One account is active on many days, so those numbers are averaged instead of added up.
    const value = metric === "active" ? Math.round((10 * sum) / days.length) / 10 : sum;
    columns.push({ from: days[0].day, to: days[days.length - 1].day, value });
  }
  return columns;
}

export function exportActivity(report: ActivityReport): string {
  const groups = Object.entries(activityMetrics) as [ActivityRole, Record<string, string>][];
  const rows = [
    ["Day", ...groups.flatMap(([role, metrics]) => Object.values(metrics).map((label) => `${role === "employer" ? "Employers" : "Jobseekers"}: ${label}`))],
    ...report.days.map((day) => [day.day, ...groups.flatMap(([role, metrics]) => Object.keys(metrics).map((metric) => activityValue(day, role, metric)))]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
