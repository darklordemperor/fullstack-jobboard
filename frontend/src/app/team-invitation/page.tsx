"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState, useSyncExternalStore, type MouseEvent } from "react";
import { EmailVerificationBanner } from "@/features/auth/presentation/components/EmailVerificationBanner";
import { useAuth } from "@/features/auth/presentation/hooks/useAuth";
import { recruitingTeam } from "@/features/employer/infrastructure/http/LaravelRecruitingTeamRepository";

const storageKey = "jobboard.team-invitation";
const actionClass = "inline-flex min-h-11 items-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60";
const linkClass = "font-semibold text-emerald-800 underline underline-offset-4";

function readToken() {
  const fragment = new URLSearchParams(window.location.hash.slice(1)).get("token");
  if (fragment !== null) return /^[a-f0-9]{64}$/.test(fragment) ? fragment : "";
  try {
    return sessionStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function subscribeToFragment(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}

export default function TeamInvitationPage() {
  const t = useJobBoardText();
  const token = useSyncExternalStore(subscribeToFragment, readToken, () => "");
  const { user, isLoading, isUnavailable, loadUser, logout } = useAuth({ autoLoad: true });
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function preserveInvitation(event: MouseEvent<HTMLAnchorElement>) {
    try {
      sessionStorage.setItem(storageKey, token);
    } catch {
      event.preventDefault();
      setError("Open the sign-in page in another tab, then return to this email link.");
    }
  }

  async function acceptInvitation() {
    setBusy(true);
    setError(null);
    try {
      await recruitingTeam.acceptEmailInvitation({ token });
      setAccepted(true);
      window.history.replaceState(null, "", "/team-invitation");
      try { sessionStorage.removeItem(storageKey); } catch { /* The invitation is already consumed. */ }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The invitation could not be accepted. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <EmailVerificationBanner />
      <main className="grid min-h-[65vh] place-items-center bg-slate-50 px-5 py-12">
        <section aria-labelledby="invitation-title" className="w-full max-w-lg space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-950 shadow-sm sm:p-8">
          <h1 id="invitation-title" className="text-2xl font-bold">{t("Recruiting team invitation")}</h1>
          {error && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
          {accepted ? (
            <>
              <p role="status" className="font-semibold text-emerald-800">{t("Invitation accepted.")}</p>
              <Link href="/employer/team" className={actionClass}>{t("Open recruiting team")}</Link>
            </>
          ) : isLoading ? (
            <p role="status" className="text-slate-700">{t("Checking your session…")}</p>
          ) : !token ? (
            <p className="text-slate-700">{t("Open the link from your invitation email or ask the workspace owner for a new one.")}</p>
          ) : isUnavailable ? (
            <button type="button" className={actionClass} onClick={() => void loadUser()}>{t("Check session again")}</button>
          ) : !user ? (
            <>
              <p className="text-slate-700">{t("Use a verified employer account with the email address that received this invitation.")}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/login?next=%2Fteam-invitation" className={actionClass} onClick={preserveInvitation}>{t("Sign in")}</Link>
                <Link href="/register?next=%2Fteam-invitation" className={linkClass} onClick={preserveInvitation}>{t("Create an account")}</Link>
              </div>
            </>
          ) : (
            <>
              <p className="break-words text-slate-700">{t("Signed in as")} <strong>{user.email}</strong></p>
              <p className="text-sm text-slate-600">{t("Accept with the verified employer account that received this email.")}</p>
              <div className="flex flex-wrap items-center gap-4">
                {user.role === "employer" && user.emailVerified && (
                  <button type="button" className={actionClass} disabled={busy} onClick={() => void acceptInvitation()}>
                    {busy ? t("Accepting…") : t("Accept invitation")}
                  </button>
                )}
                <button type="button" className={linkClass} disabled={busy} onClick={() => {
                  setError(null);
                  void logout().catch(() => setError("Could not sign out. Try again."));
                }}>{t("Use a different account")}</button>
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
