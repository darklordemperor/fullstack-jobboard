"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

type Rules = {
  timezone: string;
  weekdays: number[];
  opensAt: string;
  closesAt: string;
  daysOff: string[];
  bufferMinutes: number;
};

const defaults: Rules = {
  timezone: "Asia/Bangkok", weekdays: [1, 2, 3, 4, 5], opensAt: "09:00", closesAt: "17:00", daysOff: [], bufferMinutes: 0,
};
const endpoint = "/api/v1/employer/workday/availability";
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const inputClass = "rounded-md border border-slate-300 p-2";

export function RecruiterAvailabilityEditor() {
  const t = useJobBoardText();
  const [rules, setRules] = useState<Rules | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<{ data: Rules | null }>(endpoint, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setRules(data.data ?? defaults);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setSaved(false);
    setError(false);
    setSaving(true);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.put(endpoint, {
        timezone: String(values.get("timezone")).trim(),
        weekdays: values.getAll("weekday").map(Number),
        opensAt: values.get("opensAt"), closesAt: values.get("closesAt"),
        daysOff: String(values.get("daysOff")).split(/[\s,]+/).filter(Boolean),
        bufferMinutes: Number(values.get("bufferMinutes")),
      });
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-bold">{t("Interview working hours")}</summary>
      {error && <p role="alert" className="text-rose-800">{t("Availability could not be loaded or saved. Check the values and try again.")}</p>}
      {saved && <p role="status">{t("Interview working hours saved.")}</p>}
      {rules && <form onSubmit={(event) => void save(event)} className="space-y-3">
        <p className="text-sm text-slate-700">{t("These hours apply when you are the assigned recruiter or own the listing and no recruiter is assigned.")}</p>
        <fieldset><legend className="font-semibold">{t("Working days")}</legend>
          <div className="flex flex-wrap gap-3">{days.map((day, index) => <label key={day} className="flex items-center gap-1">
            <input type="checkbox" name="weekday" value={index + 1} defaultChecked={rules.weekdays.includes(index + 1)} />{t(day)}
          </label>)}</div>
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1">{t("Time zone")}<input required name="timezone" defaultValue={rules.timezone} className={inputClass} /></label>
          <label className="grid gap-1">{t("Opens at")}<input required type="time" name="opensAt" defaultValue={rules.opensAt} className={inputClass} /></label>
          <label className="grid gap-1">{t("Closes at")}<input required type="time" name="closesAt" defaultValue={rules.closesAt} className={inputClass} /></label>
          <label className="grid gap-1">{t("Buffer (minutes)")}<input required type="number" name="bufferMinutes" min={0} max={120} defaultValue={rules.bufferMinutes} className={inputClass} /></label>
        </div>
        <label className="grid gap-1">{t("Days off (one YYYY-MM-DD date per line)")}<textarea rows={3} name="daysOff" defaultValue={rules.daysOff.join("\n")} className={inputClass} /></label>
        <button type="submit" disabled={saving} className="rounded-md bg-emerald-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{t("Save working hours")}</button>
      </form>}
    </details>
  );
}
