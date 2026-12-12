import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
const path = "/api/v1/jobseeker/notes";
type Row = { id: number; title: string; note: string | null; priority: string };
export function BookmarkNotes() {
  const t = useJobBoardText();
  const [rows, setRows] = useState<Row[]>([]),
    [priority, filter] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const levels = ["high", "normal", "low"].map((p) => (
    <option key={p} value={p}>
      {t({ high: "High", normal: "Normal", low: "Low" }[p] ?? p)}
    </option>
  ));
  async function sync(job?: Row) {
    setBusy(true);
    setMessage("");
    try {
      if (job) {
        await apiClient.get("/sanctum/csrf-cookie");
        await apiClient.put(path + "/" + job.id, { note: job.note, priority: job.priority });
        setMessage("Note saved");
        setRows((old) => old.map((x) => (x.id === job.id ? job : x)));
      } else setRows((await apiClient.get(path)).data.data.items);
    } catch {
      setMessage("Could not update notes");
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter((x) => !priority || x.priority === priority);
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) void sync();
      }}
    >
      <summary className="cursor-pointer font-semibold text-emerald-900">
        {t("Private bookmark notes")}
      </summary>
      <label>
        {t("Filter priority")}{" "}
        <select className="my-3 rounded border p-2" value={priority} onChange={(e) => filter(e.target.value)}>
          <option value="">{t("All")}</option>
          {levels}
        </select>
      </label>
      <p role="status">{message ? t(message) : !busy && !visible.length ? t("No bookmarks here") : ""}</p>
      {visible.map((row) => (
        <form
          className="grid gap-2 border-t py-3"
          key={JSON.stringify(row)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void sync({
              ...row,
              note: String(data.get("note")).trim() || null,
              priority: String(data.get("priority")),
            });
          }}
        >
          <label className="grid gap-1 font-semibold">
            {row.title}
            <textarea
              name="note"
              className="rounded border p-2 font-normal"
              defaultValue={row.note ?? ""}
              maxLength={2000}
            />
          </label>
          <div className="flex flex-wrap gap-4">
            <label>
              {t("Priority")}{" "}
              <select name="priority" defaultValue={row.priority}>
                {levels}
              </select>
            </label>
            <button disabled={busy} className="font-bold text-emerald-800">
              {t("Save note")}
            </button>
            {row.note && (
              <button
                disabled={busy}
                type="button"
                className="text-red-700"
                onClick={() => void sync({ ...row, note: null })}
              >
                {t("Delete note")}
              </button>
            )}
          </div>
        </form>
      ))}
    </details>
  );
}
