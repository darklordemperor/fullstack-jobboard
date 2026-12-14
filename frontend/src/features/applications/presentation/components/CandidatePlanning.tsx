"use client";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import { OfferScoring } from "./OfferScoring";
import Link from "next/link";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
type Offers = operations["compareOffers"]["responses"][200]["content"]["application/json"]["data"]["items"];
type Progress = operations["readGoals"]["responses"][200]["content"]["application/json"]["data"];
type Extension = operations["readExtension"]["responses"][200]["content"]["application/json"]["data"];
const card = "rounded-xl border border-slate-200 bg-white p-4 text-sm";
const button =
  "rounded-lg border border-emerald-700 px-3 py-2 font-semibold text-emerald-900 disabled:opacity-50";
const date = (s: string, locale: string) => new Date(s).toLocaleString(locale, { timeZone: "Asia/Bangkok" });
function benefit(terms: string) {
  for (const line of terms.split("\n")) {
    const separator = line.search(/[:：]/);
    if (separator < 0) continue;
    const label = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (value && (label === "benefits" || label === "สวัสดิการ")) return value;
  }
  return undefined;
}
export function CompareOffers() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const missing = t("Not specified");
  const [offers, setOffers] = useState<Offers>();
  const [ids, select] = useState<number[]>([]);
  const [error, fail] = useState(false);
  async function load() {
    fail(false);
    try {
      const items: Offers = (await apiClient.get("/api/v1/jobseeker/compare-offers")).data.data.items;
      setOffers(items);
      select((old) => old.filter((id) => items.some((item) => item.id === id)));
    } catch {
      fail(true);
      setOffers(undefined);
    }
  }
  const chosen = offers?.filter((item) => ids.includes(item.id)) ?? [];
  const rows = [
    [
      t("Listed salary"),
      ...chosen.map((o) =>
        o.minimum == null && o.maximum == null
          ? missing
          : [o.currency, o.minimum ?? "?", "–", o.maximum ?? "?"].join(" "),
      ),
    ],
    [t("Work arrangement"), ...chosen.map((o) => [o.mode, o.location].filter(Boolean).join(" · ") || missing)],
    [t("Benefits"), ...chosen.map((o) => benefit(o.terms) ?? t("See full terms"))],
    [t("Deadline (Bangkok)"), ...chosen.map((o) => (o.deadline ? date(o.deadline, language) : missing))],
    [t("Offer terms"), ...chosen.map((o) => o.terms)],
  ];
  return (
    <details
      className={card}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="cursor-pointer font-bold">{t("Compare offers")}</summary>
      {error && <button onClick={load}>{t("Retry")}</button>}
      {offers?.length === 0 && <p>{t("No pending offers")}</p>}
      {!!offers?.length && (
        <p className="my-2">
          {t("Choose up to three offers. Salary and work arrangements come from the listing. Check the offer terms for confirmed details.")}
        </p>
      )}
      {offers?.map((o) => (
        <label key={o.id} className="block py-1">
          <input
            type="checkbox"
            checked={ids.includes(o.id)}
            disabled={ids.length >= 3 && !ids.includes(o.id)}
            onChange={(e) => select(e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id))}
          />{" "}
          {o.title} · {o.company}
        </label>
      ))}
      {!!chosen.length && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th>{t("Compare")}</th>
                {chosen.map((o) => (
                  <th className="min-w-44 p-2" key={o.id}>
                    <Link className="underline" href={"/jobseeker/applications/" + o.id}>
                      {o.title} · {o.company}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([key, ...values]) => (
                <tr key={key} className={new Set(values).size > 1 ? "bg-amber-50" : "border-t"}>
                  <th scope="row">{key}</th>
                  {values.map((v, i) => (
                    <td
                      className="whitespace-pre-wrap p-2 align-top [overflow-wrap:anywhere]"
                      key={chosen[i].id}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <OfferScoring offers={chosen}/>
        </div>
      )}
    </details>
  );
}
export function WeeklyGoals() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [data, set] = useState<Progress>();
  const [status, message] = useState("");
  const [busy, wait] = useState(false);
  async function load(form?: FormData) {
    wait(true);
    message("");
    const path = "/api/v1/jobseeker/goals";
    try {
      if (form) await apiClient.get("/sanctum/csrf-cookie");
      const response = form
        ? await apiClient.put(path, { target: Number(form.get("target")), notify: form.has("notify") })
        : await apiClient.get(path);
      set(response.data.data);
      message(form ? t("Saved") : "");
    } catch {
      message(t("Could not update goals. Please retry."));
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className={card}
      onToggle={(e) => {
        if (e.currentTarget.open && !data) void load();
      }}
    >
      <summary className="cursor-pointer font-bold">{t("Weekly application goals")}</summary>
      <p role="status">{busy ? t("Loading…") : status}</p>
      {data && (
        <>
          <form
            className="my-3 flex flex-wrap items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void load(new FormData(e.currentTarget));
            }}
          >
            <label>
              {t("Applications per week")}{" "}
              <input
                className="rounded border p-2"
                type="number"
                name="target"
                min={1}
                max={500}
                required
                defaultValue={data.target ?? 5}
              />
            </label>
            <label>
              <input type="checkbox" name="notify" defaultChecked={data.notify} /> {t("Monday in-app summary")}
            </label>
            <button type="submit" disabled={busy} className={button}>
              {t("Save goal")}
            </button>
          </form>
          {data.target && (
            <p>
              {t("This week ·")} {data.weeks[0].applications}/{data.target}{" "}
              <progress aria-label={t("Application goal")} value={data.weeks[0].applications} max={data.target} />
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {[t("Week of (Bangkok)"), t("Applications"), t("Interviews"), t("Offers")].map((k) => (
                    <th key={k} className="p-2">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.weeks.map((w) => (
                  <tr className="border-t" key={w.week}>
                    <th className="p-2">{new Date(w.week+"T00:00:00+07:00").toLocaleDateString(language,{timeZone:"Asia/Bangkok"})}</th>
                    <td>{w.applications}</td>
                    <td>{w.interviews}</td>
                    <td>{w.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </details>
  );
}
export function ExtensionRequest({
  offer,
  employer,
  refresh,
}: {
  offer: string;
  employer: boolean;
  refresh: () => void;
}) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [data, set] = useState<Extension>();
  const [days, choose] = useState(3);
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  async function load(decision?: string) {
    const path = "/api/v1/offers/" + offer + "/extension";
    wait(true);
    fail(false);
    try {
      if (decision) await apiClient.get("/sanctum/csrf-cookie");
      const response = decision
        ? await apiClient.post(path, employer ? { decision } : { days })
        : await apiClient.get(path);
      set(response.data.data);
      if (decision) refresh();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className={card}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="cursor-pointer font-bold">{t("Offer deadline extension")}</summary>
      {error && <p role="alert">{t("Unable to update this offer. Refresh to check its deadline.")}</p>}
      {data && (
        <fieldset disabled={busy} className="mt-2 flex flex-wrap items-center gap-3">
          {data.status ? (
            <p>
              {t(data.status)} · {data.until && date(data.until, language)} {t("Bangkok")}
            </p>
          ) : employer ? (
            <p>{t("No request yet")}</p>
          ) : (
            <>
              <label>
                {t("Extra days")}{" "}
                <select
                  className="rounded border p-2"
                  value={days}
                  onChange={(e) => choose(Number(e.target.value))}
                >
                  {Array.from({ length: 14 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
              <button className={button} onClick={() => void load("request")}>
                {t("Request extension")}
              </button>
            </>
          )}
          {employer && data.status === "requested" && (
            <>
              <button className={button} onClick={() => void load("approved")}>
                {t("Approve extension")}
              </button>
              <button className={button} onClick={() => void load("rejected")}>
                {t("Decline extension")}
              </button>
            </>
          )}
        </fieldset>
      )}
    </details>
  );
}
