"use client";

import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components, operations } from "@/infrastructure/http/generated/openapi";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const endpoint = "/api/v1/auth/two-factor";
type Status = operations["showTwoFactor"]["responses"][200]["content"]["application/json"];
type Setup = operations["prepareTwoFactor"]["responses"][200]["content"]["application/json"];
type Confirmed = operations["confirmTwoFactor"]["responses"][200]["content"]["application/json"];

const inputClassName = "rounded-md border border-slate-300 p-2";
const buttonClassName = "w-fit rounded-md bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-50";

function firstError(error: unknown): string {
  if (axios.isAxiosError<components["schemas"]["ErrorEnvelope"]>(error)) {
    if (error.response?.status === 429) return "Too many attempts. Wait a minute and try again.";
    const message = Object.values(error.response?.data.errors ?? {})[0]?.[0];
    if (message) return message;
  }
  return "Two-factor sign-in could not be updated. Try again.";
}

export function TwoFactorSettings() {
  const t = useJobBoardText();
  // The account may have been waiting for this, or may need it again.
  const refreshUser = useAuthStore((state) => state.loadUser);
  const [status, setStatus] = useState<Status["data"] | null>(null);
  const [setup, setSetup] = useState<Setup["data"] | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient.get<Status>(endpoint)
      .then(({ data }) => { if (active) setStatus(data.data); })
      .catch(() => { if (active) setError("Two-factor sign-in could not be loaded."); });
    return () => { active = false; };
  }, []);

  async function run(event: FormEvent, action: () => Promise<void>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await action();
      setPassword("");
    } catch (caught) {
      setError(firstError(caught));
    } finally {
      setCode("");
      setBusy(false);
    }
  }

  const prepare = async () => {
    const { data } = await apiClient.post<Setup>(endpoint, { currentPassword: password });
    setSetup(data.data);
  };
  const confirm = async () => {
    const { data } = await apiClient.post<Confirmed>(`${endpoint}/confirm`, { code });
    setRecoveryCodes(data.data.recoveryCodes);
    setSetup(null);
    setStatus({ enabled: true, recoveryCodesLeft: data.data.recoveryCodes.length });
  };
  const disable = async () => {
    await apiClient.delete(endpoint, { data: { currentPassword: password, code } });
    setRecoveryCodes(null);
    setStatus({ enabled: false, recoveryCodesLeft: 0 });
    await refreshUser();
  };

  const passwordField = (
    <label className="grid gap-1">{t("Password for two-factor sign-in")}
      <input type="password" required autoComplete="current-password" className={inputClassName} value={password} onChange={(event) => setPassword(event.target.value)} />
    </label>
  );
  const codeField = (label: string) => (
    <label className="grid gap-1">{t(label)}
      <input required maxLength={20} autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} className={inputClassName} value={code} onChange={(event) => setCode(event.target.value)} />
    </label>
  );

  return (
    <section aria-label={t("Two-factor sign-in")} className="space-y-3 border-t border-slate-200 px-6 py-4 text-sm">
      <h3 className="text-base font-bold">{t("Two-factor sign-in")}</h3>
      <p>{t("Ask for a code from your phone as well as your password.")}</p>
      {error ? <p role="alert" className="text-rose-800">{t(error)}</p> : null}

      {recoveryCodes ? (
        <div role="status" className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="font-bold">{t("Save these recovery codes now. They are shown only once.")}</p>
          <p>{t("Each code signs you in once if you lose your phone.")}</p>
          <ul className="grid grid-cols-2 gap-1 font-mono">{recoveryCodes.map((item) => <li key={item}>{item}</li>)}</ul>
          <button type="button" className="font-semibold underline" onClick={() => { setRecoveryCodes(null); void refreshUser(); }}>{t("I saved the codes")}</button>
        </div>
      ) : null}

      {status && !status.enabled && !setup ? (
        <form className="grid gap-3" onSubmit={(event) => void run(event, prepare)}>
          {passwordField}
          <button type="submit" disabled={busy} className={buttonClassName}>{t("Set up two-factor sign-in")}</button>
        </form>
      ) : null}

      {setup ? (
        <form className="grid gap-3" onSubmit={(event) => void run(event, confirm)}>
          <p>{t("In your authenticator app, add an account and enter this setup key.")}</p>
          <code className="break-all rounded-md bg-slate-100 p-2 text-base" data-testid="two-factor-key">{setup.secret.match(/.{4}/g)?.join(" ")}</code>
          <a href={setup.url} className="w-fit font-semibold text-emerald-800 underline">{t("On your phone? Open your authenticator app")}</a>
          {codeField("Code from your authenticator app")}
          <button type="submit" disabled={busy} className={buttonClassName}>{t("Turn on")}</button>
        </form>
      ) : null}

      {status?.enabled && !recoveryCodes ? (
        <form className="grid gap-3" onSubmit={(event) => void run(event, disable)}>
          <p className="font-semibold text-emerald-800">{t("Two-factor sign-in is on.")} {t("Recovery codes left:")} {status.recoveryCodesLeft}</p>
          <p>{t("To turn it off, enter your password and a code. Turn it on again to get new recovery codes.")}</p>
          {passwordField}
          {codeField("Authenticator or recovery code")}
          <button type="submit" disabled={busy} className="w-fit rounded-md border border-rose-200 px-3 py-2 font-bold text-rose-700 disabled:opacity-50">{t("Turn off")}</button>
        </form>
      ) : null}
    </section>
  );
}
