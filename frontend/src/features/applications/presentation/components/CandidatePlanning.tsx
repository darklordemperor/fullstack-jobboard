"use client";
import { useState } from "react";
import Link from "next/link";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
type Offers = operations["compareOffers"]["responses"][200]["content"]["application/json"]["data"]["items"];
type Progress = operations["readGoals"]["responses"][200]["content"]["application/json"]["data"];
type Extension = operations["readExtension"]["responses"][200]["content"]["application/json"]["data"];
const card = "rounded-xl border border-slate-200 bg-white p-4 text-sm";
const button =
  "rounded-lg border border-emerald-700 px-3 py-2 font-semibold text-emerald-900 disabled:opacity-50";
const date = (s: string) => new Date(s).toLocaleString(undefined, { timeZone: "Asia/Bangkok" });
const missing = "Not specified";
function benefit(terms: string) {
  return /(?:^|\n)\s*(?:benefits|สวัสดิการ)\s*[:：]\s*([^\n]+)/i.exec(terms)?.[1] ?? "See full terms";
}
export function CompareOffers() {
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
      "Listed salary",
      ...chosen.map((o) =>
        o.minimum == null && o.maximum == null
          ? missing
          : [o.currency, o.minimum ?? "?", "–", o.maximum ?? "?"].join(" "),
      ),
    ],
    ["Work arrangement", ...chosen.map((o) => [o.mode, o.location].filter(Boolean).join(" · ") || missing)],
    ["Benefits", ...chosen.map((o) => benefit(o.terms))],
    ["Deadline (Bangkok)", ...chosen.map((o) => (o.deadline ? date(o.deadline) : missing))],
    ["Offer terms", ...chosen.map((o) => o.terms)],
  ];
  return (
    <details
      className={card}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="cursor-pointer font-bold">Compare offers</summary>
      {error && <button onClick={load}>Retry</button>}
      {offers?.length === 0 && <p>No pending offers</p>}
      {!!offers?.length && (
        <p className="my-2">
          Choose up to three offers. Salary and work arrangements come from the listing. Check the offer terms
          for confirmed details.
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
                <th>Compare</th>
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
        </div>
      )}
    </details>
  );
}
export function WeeklyGoals() {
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
      message(form ? "Saved" : "");
    } catch {
      message("Could not update goals. Please retry.");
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
      <summary className="cursor-pointer font-bold">Weekly application goals</summary>
      <p role="status">{busy ? "Loading…" : status}</p>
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
              Applications per week{" "}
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
              <input type="checkbox" name="notify" defaultChecked={data.notify} /> Monday in-app summary
            </label>
            <button type="submit" disabled={busy} className={button}>
              Save goal
            </button>
          </form>
          {data.target && (
            <p>
              This week · {data.weeks[0].applications}/{data.target}{" "}
              <progress aria-label="Application goal" value={data.weeks[0].applications} max={data.target} />
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {["Week of (Bangkok)", "Applications", "Interviews", "Offers"].map((k) => (
                    <th key={k} className="p-2">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.weeks.map((w) => (
                  <tr className="border-t" key={w.week}>
                    <th className="p-2">{w.week}</th>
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
      <summary className="cursor-pointer font-bold">Offer deadline extension</summary>
      {error && <p role="alert">Unable to update this offer. Refresh to check its deadline.</p>}
      {data && (
        <fieldset disabled={busy} className="mt-2 flex flex-wrap items-center gap-3">
          {data.status ? (
            <p>
              {data.status} · {data.until && date(data.until)} Bangkok
            </p>
          ) : employer ? (
            <p>No request yet</p>
          ) : (
            <>
              <label>
                Extra days{" "}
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
                Request extension
              </button>
            </>
          )}
          {employer && data.status === "requested" && (
            <>
              <button className={button} onClick={() => void load("approved")}>
                Approve extension
              </button>
              <button className={button} onClick={() => void load("rejected")}>
                Decline extension
              </button>
            </>
          )}
        </fieldset>
      )}
    </details>
  );
}
