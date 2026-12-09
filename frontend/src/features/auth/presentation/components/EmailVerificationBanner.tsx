"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useState } from "react";
import { accountSecurity } from "@/features/auth/composition/authDependencies";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";

export function EmailVerificationBanner() {
  const t = useJobBoardText();
  const user = useAuthStore((state) => state.user);
  const loadUser = useAuthStore((state) => state.loadUser);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  if (user?.emailVerified !== false) return null;

  async function run(action: "resend" | "check") {
    setPending(true);
    setMessage("");
    try {
      if (action === "resend") {
        await accountSecurity.resendEmailVerification();
        setMessage("Check your inbox for a verification link.");
      } else {
        const account = await loadUser();
        if (account?.emailVerified === false) setMessage("Your email is still pending.");
      }
    } catch {
      setMessage("Unable to send another link right now. Try again in a minute.");
    } finally {
      setPending(false);
    }
  }

  return (
    <aside aria-label={t("Email verification")} className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
        <div>
          <p className="text-sm font-semibold">{t("Verify your email address")}</p>
          <p className="mt-0.5 text-sm">{t("Open the verification link sent to")} {user.email}.</p>
          {message && <p role="status" className="mt-1 text-sm">{t(message)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} className="rounded-md border border-amber-700 px-3 py-2 text-sm font-semibold disabled:opacity-60" onClick={() => void run("resend")}>
            {t("Resend link")}
          </button>
          <button type="button" disabled={pending} className="rounded-md px-3 py-2 text-sm font-semibold underline disabled:opacity-60" onClick={() => void run("check")}>
            {t("Check status")}
          </button>
        </div>
      </div>
    </aside>
  );
}
