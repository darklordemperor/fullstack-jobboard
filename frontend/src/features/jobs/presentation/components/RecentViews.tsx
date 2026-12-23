import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import Link from "next/link";
const path = "/api/v1/jobseeker/recent";
export async function recordView(id: number) {
  try {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.put(path + "/" + id);
  } catch {
    /* Viewing a listing does not depend on history. */
  }
}
export function RecentViews() {
  const t = useJobBoardText();
  const [rows, setRows] = useState<{ id: number; title: string; active: boolean }[]>([]);
  const [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  async function refresh(remove?: number) {
    setBusy(true);
    setError(false);
    try {
      if (remove !== undefined) {
        await apiClient.get("/sanctum/csrf-cookie");
        await apiClient.delete(path + (remove ? "/" + remove : ""));
      }
      setRows((await apiClient.get(path)).data.data.items);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) void refresh();
      }}
    >
      <summary className="cursor-pointer font-semibold text-emerald-900">{t("Recently viewed")}</summary>
      {error && <button onClick={() => void refresh()}>{t("Retry")}</button>}
      {!error && !busy && !rows.length && <p>{t("No recent views")}</p>}
      {rows.map((job) => (
        <div key={job.id} className="flex justify-between gap-4 border-b py-3">
          {job.active ? (
            <Link className="underline" href={"/jobseeker/browse/" + job.id}>
              {job.title}
            </Link>
          ) : (
            <span>
              {job.title} · {t("Closed")}
            </span>
          )}
          <button disabled={busy} onClick={() => void refresh(job.id)}>
            {t("Remove")}
          </button>
        </div>
      ))}
      {!!rows.length && (
        <button className="mt-3 text-red-700" disabled={busy} onClick={() => void refresh(0)}>
          {t("Clear history")}
        </button>
      )}
    </details>
  );
}
