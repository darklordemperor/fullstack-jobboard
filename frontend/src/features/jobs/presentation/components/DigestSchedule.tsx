"use client";
import { useEffect, useId, useState } from "react";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { SavedJobSearch } from "../../infrastructure/http/LaravelSavedJobSearchRepository";

export function nextDigest(
  zone: string,
  time: string,
  frequency: string,
  last?: string | null,
  now = new Date(),
) {
  try {
    const fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const [day, clock] = fmt.format(now).split(" ");
    if (frequency === "instant") return "Instant";
    const next = new Date(day + "T00:00:00Z");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
    const earliest = last ? Date.parse(last + "T00:00:00Z") + (frequency === "weekly" ? 7 : 1) * 86400000 : 0;
    if (+next >= earliest && clock >= time) return "Due now";
    return new Date(Math.max(+next, earliest)).toISOString().slice(0, 10) + " " + time + " · " + zone;
  } catch {
    return null;
  }
}

export function DigestSchedule({
  search,
  preferred,
  control,
}: {
  search: SavedJobSearch;
  preferred: string;
  control: string;
}) {
  const t = useJobBoardText(),
    id = useId();
  const [input, setInput] = useState<string>();
  const zone = input ?? search.delivery?.timezone ?? preferred;
  const [time, setTime] = useState(search.delivery?.time ?? "08:00");
  const [frequency, setFrequency] = useState<string>(search.delivery?.frequency ?? "daily");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const preview = nextDigest(zone, time, frequency, search.lastDigestOn, now);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid">
        {t("Frequency")}
        <select
          className={control}
          name="frequency"
          value={frequency}
          onChange={(e) => setFrequency(e.target.value)}
        >
          {["instant", "daily", "weekly"].map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
      <label hidden={frequency === "instant"}>
        {t("Delivery time")}
        <input
          className={control}
          name="time"
          type="time"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>
      <label className="grid">
        {t("Time zone")}
        <input
          className={control}
          name="timezone"
          list={id}
          required
          value={zone}
          aria-invalid={!preview}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>
      <datalist id={id}>
        {["UTC", ...Intl.supportedValuesOf("timeZone")].map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
      {preview ? (
        <p role="status">
          {t("Next scheduled check")} · {t(preview)}
        </p>
      ) : (
        <p className="text-red-700" role="alert">
          {t("Choose a valid time zone")}
        </p>
      )}
    </div>
  );
}
