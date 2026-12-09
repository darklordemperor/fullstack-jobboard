"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthRequestError } from "@/features/auth/application/errors/AuthRequestError";
import { accountSecurity } from "@/features/auth/composition/authDependencies";
import { useAccountLink } from "../hooks/useAccountLink";
import { useAuthFormReady } from "../hooks/useAuthFormReady";

const inputClass = "h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:ring-2 focus:ring-emerald-600";
const linkClass = "inline-flex text-sm font-semibold text-emerald-700 hover:underline";

export function PasswordRecoveryForm({ mode }: { mode: "request" | "reset" }) {
  const t = useJobBoardText();
  const ready = useAuthFormReady();
  const params = useAccountLink();
  const token = params.get("token");
  const email = params.get("email");
  const resetting = mode === "reset";
  const invalidLink = resetting && (!token || !email);
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      if (resetting) {
        if (!token || !email) return;
        const password = String(fields.get("password"));
        const confirmation = String(fields.get("confirmation"));
        if (password !== confirmation) {
          setError("The passwords must match.");
          return;
        }
        await accountSecurity.resetPassword({ email, token, password, password_confirmation: confirmation });
      } else {
        await accountSecurity.requestPasswordReset(String(fields.get("email")));
      }
      setCompleted(true);
    } catch (failure) {
      setError(failure instanceof AuthRequestError ? failure.message : "The request could not be completed. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (completed) {
    return (
      <>
        <p role="status" className="text-sm text-slate-700">
          {resetting ? t("Password changed. Sign in with your new password.") : t("If the account can be recovered, you will receive a reset link.")}
        </p>
        <Link className={linkClass} href="/login">{t("Sign in")}</Link>
      </>
    );
  }

  if (ready && invalidLink) {
    return (
      <>
        <p role="alert" className="text-sm text-slate-700">{t("This password reset link is incomplete.")}</p>
        <Link className={linkClass} href="/forgot-password">{t("Request a new link")}</Link>
      </>
    );
  }

  return (
    <>
      <form method="post" onSubmit={submit}>
        <fieldset disabled={!ready || pending} className="space-y-4">
          {resetting ? (
            <>
              {email && <p className="break-all text-sm text-slate-600">{email}</p>}
              <label className="grid gap-2 text-sm font-semibold">
                {t("New password")}
                <input name="password" className={inputClass} type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                {t("Confirm new password")}
                <input name="confirmation" className={inputClass} type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </label>
            </>
          ) : (
            <label className="grid gap-2 text-sm font-semibold">
              {t("Email")}
              <input name="email" className={inputClass} type="email" autoComplete="email" required maxLength={255} />
            </label>
          )}
          {error && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          <button className="h-11 w-full rounded-md bg-slate-950 px-4 text-sm font-bold text-white disabled:opacity-60" type="submit">
            {pending ? t("Please wait…") : resetting ? t("Set new password") : t("Send reset link")}
          </button>
        </fieldset>
      </form>
      <Link className={linkClass} href={resetting ? "/forgot-password" : "/login"}>
        {resetting ? t("Request another reset link") : t("Back to sign in")}
      </Link>
    </>
  );
}
