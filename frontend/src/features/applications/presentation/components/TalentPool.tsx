"use client";
import { FilterPresets } from "@/features/employer/presentation/FilterPresets";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
type Pool = operations["listTalent"]["responses"][200]["content"]["application/json"]["data"];
const button = "rounded-lg border border-emerald-800 p-2 font-semibold text-emerald-900";
const field = "min-w-0 rounded-lg border border-slate-300 p-2";
const uri = "/api/v1/employer/talent";
export function PoolConsent({ id }: { id: number }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [expiry, set] = useState<string | null>();
  const [error, fail] = useState(false),
    [busy, wait] = useState(false);
  async function update(write = false) {
    wait(true);
    fail(false);
    try {
      const path = "/api/v1/jobseeker/applications/" + id + "/talent";
      if (write) await apiClient.get("/sanctum/csrf-cookie");
      const result = write
        ? expiry
          ? await apiClient.delete(path)
          : await apiClient.post(path)
        : await apiClient.get(path);
      set(result.data.data.expires);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="rounded-xl border bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) void update();
      }}
    >
      <summary className="cursor-pointer font-bold">{t("Future opportunities")}</summary>
      <p className="my-2">
        {t("Allow this employer’s recruiting team to keep your name, submitted skills and experience for 90 days, add private notes and invite you to other jobs. Withdrawal removes your membership and pool notes for this employer.")}
      </p>
      {error && <p role="alert">{t("Unable to update consent. Please retry.")}</p>}
      {expiry && <p>{t("Member until")} {new Date(expiry).toLocaleDateString(language,{timeZone:"Asia/Bangkok"})}</p>}
      {expiry !== undefined && (
        <button disabled={busy} className={button} onClick={() => void update(true)}>
          {expiry ? t("Withdraw consent") : t("Join talent pool")}
        </button>
      )}
    </details>
  );
}
export function TalentPool() {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [result, set] = useState<Pool>();
  const [filters, filter] = useState<Record<string, string>>({});
  const [page, move] = useState(1);
  const [busy, wait] = useState(false),
    [status, message] = useState("");
  async function load(p: number, q = filters) {
    wait(true);
    message("");
    try {
      set((await apiClient.get(uri, { params: { ...q, page: p } })).data.data);
      filter(q);
      move(p);
    } catch {
      set(undefined);
      message(t("Unable to load the talent pool."));
    } finally {
      wait(false);
    }
  }
  async function submit(id: number, form: FormData, invite: boolean) {
    wait(true);
    message("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      if (invite) await apiClient.post(uri + "/" + id + "/invite", { listing: Number(form.get("listing")) });
      else await apiClient.put(uri + "/" + id, { tags: form.get("tags"), notes: form.get("notes") });
      message(invite ? t("Invitation sent") : t("Notes saved"));
    } catch {
      message(t("Unable to save. Check membership, listing availability and prior invitations."));
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="rounded-xl border bg-white p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) void load(1);
      }}
    >
      <summary className="cursor-pointer font-bold">{t("Talent pool")}</summary>
      <fieldset disabled={busy}>
        <form key={JSON.stringify(filters)}
          className="my-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void load(1, {
              search: String(form.get("search")),
              skill: String(form.get("skill")),
              experience: String(form.get("experience")),
            });
          }}
        >
          <input
            className={field}
            aria-label={t("Name or tag")}
            name="search" defaultValue={filters.search}
            placeholder={t("Name or tag")}
            maxLength={100}
          />
          <input className={field} aria-label={t("Skill")} name="skill" defaultValue={filters.skill} placeholder={t("Skill")} maxLength={80} />
          <input
            className={field}
            aria-label={t("Experience")}
            name="experience" defaultValue={filters.experience}
            placeholder={t("Experience")}
            maxLength={100}
          />
          <button type="submit" className={button}>{t("Search pool")}</button>
        </form>
        <FilterPresets area="pool" filters={filters} apply={values=>void load(1,values)}/>
        <p role="status">{busy ? t("Loading…") : status}</p>
        {result?.items.length === 0 && <p>{t("No matching members")}</p>}
        {result?.items.map((m) => (
          <article key={m.id} className="space-y-2 border-t py-4">
            <h3 className="font-bold">
              {m.name} · {t("expires")} {new Date(m.expires).toLocaleDateString(language,{timeZone:"Asia/Bangkok"})}
            </h3>
            <p>{m.skills.join(", ")}</p>
            <p className="break-words">{m.experience}</p>
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(m.id, new FormData(e.currentTarget), false);
              }}
            >
              <input
                name="tags"
                aria-label={t("Tags")}
                className={field}
                defaultValue={m.tags}
                placeholder={t("Tags")}
                maxLength={200}
              />
              <textarea
                name="notes"
                aria-label={t("Private team notes")}
                className={field}
                defaultValue={m.notes}
                placeholder={t("Private team notes")}
                maxLength={2000}
              />
              <button type="submit" className={button}>{t("Save notes")}</button>
            </form>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(m.id, new FormData(e.currentTarget), true);
              }}
            >
              <select className={field} required aria-label={t("Open job")} name="listing" defaultValue="">
                <option value="">{t("Choose another job")}</option>
                {result.jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} #{job.id}
                  </option>
                ))}
              </select>
              <button type="submit" className={button}>{t("Invite to apply")}</button>
            </form>
          </article>
        ))}
        {page > 1 && (
          <button className={button} onClick={() => void load(page - 1)}>
            {t("Previous members")}
          </button>
        )}
        {result && page < result.lastPage && (
          <button className={button} onClick={() => void load(page + 1)}>
            {t("Next members")}
          </button>
        )}
      </fieldset>
    </details>
  );
}
