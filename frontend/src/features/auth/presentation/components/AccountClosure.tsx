"use client";

import { useState, type FormEvent } from "react";
import { employerClosureReasons } from "@/features/auth/domain/employerClosureReasons";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

type PreviewOf<Operation extends "previewCandidateAccountClosure" | "previewEmployerAccountClosure"> =
  operations[Operation]["responses"][200]["content"]["application/json"]["data"];
type Preview = PreviewOf<"previewCandidateAccountClosure"> | PreviewOf<"previewEmployerAccountClosure">;

const effects = {
  jobseeker: "Closing the account signs you out, removes access to your resumes, and removes personal details from application history. Hiring records are retained.",
  employer: "Closing the account signs you out, closes your published jobs, and ends your team's access. Your name, company profile, notes, and templates are deleted. Applicants keep their application history and messages. We keep monthly totals, such as team size and average interview score, without your name.",
};

export function AccountClosure({ role }: Readonly<{ role: keyof typeof effects }>) {
  const endpoint = `/api/v1/${role}/account-closure`;
  const action = role === "employer" ? "Close employer account" : "Close candidate account";
  const t = useJobBoardText();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const blocked = !!preview && (preview.openApplications > 0 || preview.incompleteOnboarding > 0);

  async function load() {
    setBusy(true);
    setError("");
    try {
      const { data } = await apiClient.get<{ data: Preview }>(endpoint);
      setPreview(data.data);
    } catch {
      setError("The account closure review could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  async function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview || !confirmed || blocked || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(endpoint, { password, confirmed, ...(reason && { reason }) });
      window.location.replace("/login");
    } catch {
      setError("Account closure could not be completed. Check your password and review outstanding tasks again.");
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <section aria-label={t(action)} className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm">
      <button type="button" disabled={busy} className="font-semibold text-rose-800 underline" onClick={() => void load()}>{t("Review account closure")}</button>
      {error && <p role="alert" className="text-rose-800">{t(error)}</p>}
      {preview && (
        <form className="space-y-2" onSubmit={(event) => void close(event)}>
          <p>{t("Open applications")} {preview.openApplications} · {t("Incomplete onboarding tasks")} {preview.incompleteOnboarding}{"resumeCopies" in preview
            ? <> · {t("Resume copies to remove")} {preview.resumeCopies}</>
            : <> · {t("Published jobs to close")} {preview.publishedListings} · {t("Team members who lose access")} {preview.teamMembers} · {t("Applications to hand back to other teams")} {preview.assignedElsewhere}</>}</p>
          {blocked ? <p>{t("Resolve open applications and onboarding tasks before closing the account.")}</p> : <>
            <p>{t(effects[role])}</p>
            {role === "employer" && (
              <label className="grid gap-1">{t("Why are you closing the account? (optional)")}
                <select className="rounded-md border border-slate-300 p-2" value={reason} onChange={(event) => setReason(event.target.value)}>
                  <option value="">{t("Prefer not to say")}</option>
                  {Object.entries(employerClosureReasons).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                </select>
              </label>
            )}
            <label className="grid gap-1">{t("Password to close account")}
              <input type="password" required maxLength={255} autoComplete="current-password" className="rounded-md border border-slate-300 p-2" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{t("I understand that account closure is permanent.")}</label>
            <button type="submit" disabled={busy || !confirmed || !password} className="rounded-md bg-rose-800 px-3 py-2 font-bold text-white disabled:opacity-50">{t(action)}</button>
          </>}
        </form>
      )}
    </section>
  );
}
