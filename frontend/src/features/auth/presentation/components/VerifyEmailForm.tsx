"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState } from "react";
import { accountSecurity } from "@/features/auth/composition/authDependencies";
import { useAccountLink } from "../hooks/useAccountLink";
import { useAuthFormReady } from "../hooks/useAuthFormReady";

export function VerifyEmailForm() {
  const t = useJobBoardText();
  const ready = useAuthFormReady();
  const signedPath = useAccountLink().get("verification");
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState(false);

  async function confirm() {
    if (!signedPath) return;
    setPending(true);
    setError(false);
    try {
      await accountSecurity.verifyEmail(signedPath);
      setVerified(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {verified ? (
        <p role="status" className="text-sm text-emerald-800">{t("Email address verified. You can return to JobBoard.")}</p>
      ) : (
        <>
          {(error || (ready && !signedPath)) ? (
            <p role="alert" className="text-sm text-rose-800">{t("This verification link could not be used. Sign in to request a new one.")}</p>
          ) : (
            <p className="text-sm text-slate-600">{t("Confirm that this email address belongs to you.")}</p>
          )}
          {(!ready || signedPath) && (
            <button type="button" disabled={!ready || pending} onClick={() => void confirm()} className="h-11 w-full rounded-md bg-slate-950 px-4 text-sm font-bold text-white disabled:opacity-60">
              {pending ? t("Verifying…") : t("Verify email address")}
            </button>
          )}
        </>
      )}
      <Link href={verified ? "/jobs" : "/login"} className="inline-flex text-sm font-semibold text-emerald-700 hover:underline">
        {verified ? t("Browse jobs") : t("Sign in")}
      </Link>
    </>
  );
}
