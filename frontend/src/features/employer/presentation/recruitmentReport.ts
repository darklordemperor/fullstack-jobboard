import type { operations } from "@/infrastructure/http/generated/openapi";
export type Report =
  operations["recruitmentAnalytics"]["responses"][200]["content"]["application/json"]["data"];
export const metrics = {
  applications: "Applications",
  hires: "Hires",
  interviewed: "Interviews",
  offers: "Offers",
  accepted: "Accepted",
  hireRate: "Applications to hires",
  daysToHire: "Days to hire",
  interviewRate: "Interviews to offers",
  acceptanceRate: "Offer acceptance",
} as const;
export type Metric = keyof typeof metrics;
export const keys = Object.keys(metrics) as Metric[];
export function cell(value: string | number | null) {
  const text = String(value ?? "");
  return '"' + (/^\s*[=+\-@]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
}
export type Filters = {listing?: string; stage?: string; recruiter?: string; source?: string; page?: number};
export const dimensions = ["listing","stage","source","recruiter"] as const;
export function removeFilter(filters: Filters,key: typeof dimensions[number]) {
  return {...filters,[key]:undefined,page:1};
}
export function exportReport(data: Report, selected?: "current" | "previous", filters: Filters={}) {
  const rows: (string | number | null)[][] = [
    ["From", "To", "Group", "Name", "Value", "Applications", "Hires", "Active", "Oldest days"],
  ];
  for (const p of selected  ? [data[selected]] : [data.current, data.previous]) {
    for (const key of dimensions) {
      if(filters[key]) rows.push([p.from,p.to,"Filter",key,filters[key]!,null,null,null,null]);
    }
    for (const k of keys) rows.push([p.from, p.to, "Metric", metrics[k], p[k], null, null, null, null]);
    for (const g of ["sources", "recruiters"] as const)
      for (const r of p[g])
        rows.push([p.from, p.to, g, r.name, null, r.applications, r.hires, r.active, null]);
    for (const r of p.stages)
      rows.push([p.from, p.to, "Stage", r.name, null, null, null, r.count, r.oldestDays]);
  }
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
