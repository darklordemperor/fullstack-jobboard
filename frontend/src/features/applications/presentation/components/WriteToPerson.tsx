"use client";

import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";
import { sharedProfiles, type PersonJob } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const problems: Record<number, string> = {
  403: "Your account cannot write to jobseekers for this workspace.",
  404: "This profile or job is no longer available.",
  409: "This person already heard from you about this job, or applied for it.",
  429: "You have written to many people. Please wait an hour and try again.",
};

export function WriteToPerson({ id }: { id: number }) {
  const t = useJobBoardText();
  const [jobs, setJobs] = useState<PersonJob[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    sharedProfiles.jobs(id)
      .then((list) => { if (active) setJobs(list); })
      .catch(() => { if (active) setError("Your open jobs could not be loaded."); });
    return () => { active = false; };
  }, [id]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const listing = Number(values.get("listing"));
    setBusy(true);
    setSent(false);
    setError("");
    try {
      await sharedProfiles.write(id, listing, String(values.get("message")).trim());
      setJobs((current) => current?.map((job) => (job.id === listing ? { ...job, sent: true } : job)) ?? null);
      form.reset();
      setSent(true);
    } catch (reason) {
      const status = axios.isAxiosError(reason) ? reason.response?.status : undefined;
      setError(problems[status ?? 0] ?? "Your message could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const open = jobs?.filter((job) => !job.sent) ?? [];
  return (
    <section aria-labelledby="write-title" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
      <h2 id="write-title" className="text-xl font-bold">{t("Write about a job")}</h2>
      <p className="mt-1 text-sm text-slate-700">{t("You can write once per job. The jobseeker gets a notification with a link to the job and can apply there.")}</p>
      {sent && <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">{t("Your message was sent.")}</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-rose-800">{t(error)}</p>}
      {jobs && open.length === 0 && <p className="mt-3 text-sm text-slate-700">{t("You have no other open job to write about.")}</p>}
      {open.length > 0 && (
        <form onSubmit={send} className="mt-4 space-y-4">
          <label className="block text-sm font-semibold">
            {t("Open job")}
            <select name="listing" required defaultValue="" className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">{t("Choose a job")}</option>
              {open.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {t("Message")}
            <textarea name="message" required minLength={10} maxLength={500} rows={4} className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <button type="submit" disabled={busy} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
            {busy ? t("Sending…") : t("Send message")}
          </button>
        </form>
      )}
    </section>
  );
}
