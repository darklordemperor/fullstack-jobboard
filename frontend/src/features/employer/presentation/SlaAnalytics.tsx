import { useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { cell } from "./recruitmentReport";

type Envelope = operations["slaTrends"]["responses"][200]["content"]["application/json"];
type Options = { id: number; name: string }[];
const headings = ["Period", "Current recruiter", "Stage entry recruiter", "Stage", "Completed", "Average hours", "Delayed", "No recorded limit", "Compliance (%)"];

export function SlaAnalytics({ listings, recruiters }: Readonly<{ listings: Options; recruiters: Options }>) {
  const t = useJobBoardText();
  const [rows, setRows] = useState<Envelope["data"]["rows"]>();
  const [rank, setRank] = useState(false);
  const [status, setStatus] = useState("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = Object.fromEntries([...new FormData(event.currentTarget)].filter(([, v]) => v));
    setRows(undefined);
    setStatus("loading");
    try {
      const response = await apiClient.get<Envelope>("/api/v1/employer/workday/sla-trends", { params });
      setRows(response.data.data.rows);
      setStatus("ready");
    } catch { setStatus("error"); }
  }
  function entryName(row: Envelope["data"]["rows"][number]) {
    if (!row.entryRecorded) return t("Missing history");
    if (!row.entryRecruiterId) return t("Unassigned");
    return (row.entryRecruiter ?? t("Former recruiter")) + " #" + row.entryRecruiterId;
  }
  const sorted = rows && rank ? [...rows].sort((a,b) => b.delayed-a.delayed) : rows;
  const values = sorted?.map(r => [r.period, r.recruiterId ? r.recruiter + " #" + r.recruiterId : t("Unassigned"), entryName(r), t(r.stage[0].toUpperCase()+r.stage.slice(1)), r.completed, r.hours, r.delayed, r.unknown, r.compliance]);
  function download() {
    const csv = [headings.map((heading) => t(heading)), ...values!].map(row => row.map(cell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    link.download = "sla.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return <details className="rounded-xl border p-4">
    <summary className="cursor-pointer font-semibold">{t("SLA trends")}</summary>
    <p className="my-3 text-sm">{t("Completed stages by Bangkok entry date and current recruiter. Compliance excludes stages with no recorded limit at entry.")}</p>
    <form onSubmit={submit} onChange={() => setRows(undefined)}>
      <fieldset disabled={status === "loading"} className="flex flex-wrap gap-4">
        <select name="period" aria-label={t("Period")}><option value="week">{t("Weekly")}</option><option value="month">{t("Monthly")}</option></select>
        {([["listing", "All listings", listings], ["recruiter", "All recruiters", recruiters]] as const).map(([name, label, options]) =>
          <select key={name} name={name} aria-label={t(label)}><option value="">{t(label)}</option>
            {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>)}
        <button type="submit" className="font-semibold text-emerald-800 underline">{t("Compare stages")}</button>
      </fieldset>
    </form>
    {status === "error" && <p role="alert">{t("Unable to load SLA trends.")}</p>}
    {values?.length === 0 && <p>{t("No completed stages.")}</p>}
    {!!values?.length && <div className="mt-4 overflow-auto">
      <label><input type="checkbox" checked={rank} onChange={event => setRank(event.target.checked)}/> {t("Most delays first")}</label>
      <table className="w-full text-left text-sm"><thead><tr>{headings.map(h => <th className="p-2" key={h}>{t(h)}</th>)}</tr></thead>
      <tbody>{values.map(row => <tr className="border-t" key={row.slice(0,4).join("/")}>{row.map((v,i) => <td className="p-2" key={headings[i]}>{v ?? "—"}</td>)}</tr>)}</tbody></table>
      <button type="button" onClick={download} className="mt-3 underline">{t("Export CSV")}</button>
    </div>}
  </details>;
}
