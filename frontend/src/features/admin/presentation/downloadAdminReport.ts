import type { AdminDashboard, AdminUserPage } from "@/features/admin/domain/entities/AdminDashboard";

export function downloadAdminReport(dashboard: AdminDashboard, users: AdminUserPage["items"]): void {
  const rows: string[][] = [
    ["Section", "Key", "Value", "Extra"],
    ["Metric", "Total users", String(dashboard.stats.totalUsers.value), String(dashboard.stats.totalUsers.changePercent ?? "")],
    ["Metric", "Employers", String(dashboard.stats.totalEmployers.value), String(dashboard.stats.totalEmployers.changePercent ?? "")],
    ["Metric", "Jobseekers", String(dashboard.stats.totalJobseekers.value), String(dashboard.stats.totalJobseekers.changePercent ?? "")],
    ["Metric", "Job listings", String(dashboard.stats.totalJobListings.value), String(dashboard.stats.totalJobListings.changePercent ?? "")],
    ["Metric", "Applications today", String(dashboard.stats.applicationsToday.value), String(dashboard.stats.applicationsToday.changePercent ?? "")],
    ["Metric", "Hires this month", String(dashboard.stats.hiresThisMonth.value), String(dashboard.stats.hiresThisMonth.changePercent ?? "")],
    ...dashboard.growth.map((point) => [
      "Growth",
      point.month,
      `users:${point.newUsers}|jobs:${point.newJobListings}|applications:${point.applications}`,
      "",
    ]),
    ["Closed employer accounts", "All time", String(dashboard.employerClosures.total), ""],
    ...dashboard.employerClosures.months.map((month) => [
      "Closed employer accounts",
      month.month,
      `accounts:${month.accounts}|teamMembers:${month.teamMembers}|averageScore:${month.averageScore ?? ""}|scores:${month.feedbackCount}|talentPool:${month.talentPool}|templates:${month.templates}|draftJobs:${month.draftListings}`,
      Object.entries(month.reasons).map(([reason, count]) => `${reason}:${count}`).join("|"),
    ]),
    ...users.map((user) => [
      "User",
      user.email,
      user.name,
      `${user.role}:${user.status}`,
    ]),
  ];

  const csv = rows
    .map((row) =>
      row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `jobboard-admin-report-${dashboard.generatedAt.slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
