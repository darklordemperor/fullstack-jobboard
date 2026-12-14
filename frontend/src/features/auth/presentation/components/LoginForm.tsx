"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthRequestError } from "@/features/auth/application/errors/AuthRequestError";
import { resolvePostAuthRedirect } from "@/features/auth/domain/navigation/roleNavigation";
import { useAuth } from "@/features/auth/presentation/hooks/useAuth";
import { useAuthFormReady } from "@/features/auth/presentation/hooks/useAuthFormReady";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { setJobSearchLanguage } from "@/infrastructure/localization/setJobSearchLanguage";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const language = useJobSearchLanguage();
  const t = (message: string) => jobSearchText(language, message);
  const ready = useAuthFormReady();
  const { login } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setError,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const user = await login(values.email, values.password);
      const redirectTo = resolvePostAuthRedirect(user.role, nextPath);
      if (user.locale && user.locale !== language) {
        const preference = new FormData();
        preference.set("language", user.locale);
        await setJobSearchLanguage(preference).catch(() => {});
      }

      // Reload the protected destination with the new session cookie.
      window.location.replace(redirectTo);
    } catch (error) {
      const validationErrors = error instanceof AuthRequestError ? error.fieldErrors : {};

      Object.entries(validationErrors).forEach(([field, messages]) => {
        if (field === "email" || field === "password") {
          setError(field, { message: messages[0] });
        }
      });

      setFormError(
        error instanceof AuthRequestError
          ? error.message
          : "Unable to sign in with those credentials.",
      );
    }
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-6 py-12 text-slate-950">
      <section className="grid w-full max-w-5xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm md:grid-cols-[0.9fr_1.1fr]">
        <div className="hidden bg-brand-surface p-10 text-white md:flex md:flex-col md:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-300">Job Board</p>
            <h1 className="mt-8 max-w-sm text-4xl font-semibold leading-tight">
              {t("Hire faster, search smarter, and keep every application moving.")}
            </h1>
          </div>
          <div className="grid gap-4 text-sm text-slate-300">
            <p>Sanctum session auth</p>
            <p>{t("Employer and jobseeker dashboards")}</p>
            <p>Laravel REST API ready</p>
          </div>
        </div>

        <div className="px-6 py-8 sm:px-10 md:px-12 md:py-14">
          <div className="mb-8">
            <p className="text-sm font-medium text-emerald-700">{t("Welcome back")}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-normal">{t("Sign in")}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {t("Use your Laravel account credentials to continue.")}
            </p>
          </div>

          <form className="grid gap-5" method="post" onSubmit={onSubmit} noValidate>
            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-800" htmlFor="email">
                {t("Email")}
              </label>
              <input
                className="h-11 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                id="email"
                disabled={!ready}
                type="email"
                autoComplete="email"
                {...register("email")}
              />
              {errors.email?.message ? (
                <p className="text-sm text-red-600">{t(errors.email.message)}</p>
              ) : null}
            </div>

            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-800" htmlFor="password">
                {t("Password")}
              </label>
              <input
                className="h-11 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                id="password"
                disabled={!ready}
                type="password"
                autoComplete="current-password"
                {...register("password")}
              />
              {errors.password?.message ? (
                <p className="text-sm text-red-600">{t(errors.password.message)}</p>
              ) : null}
            </div>

            {formError ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {t(formError)}
              </div>
            ) : null}

            <button
              className="flex h-11 items-center justify-center rounded-md bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={!ready || isSubmitting}
            >
              {isSubmitting ? t("Signing in...") : t("Sign in")}
            </button>
          </form>

          <Link href="/forgot-password" className="mt-4 inline-flex text-sm font-semibold text-emerald-700 hover:underline">
            {t("Forgot your password?")}
          </Link>

          <p className="mt-8 text-sm text-slate-600">
            {t("Need an account?")}{" "}
            <Link className="font-semibold text-emerald-700 hover:text-emerald-800" href={nextPath ? { pathname: "/register", query: { next: nextPath } } : "/register"}>
              {t("Create one")}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
