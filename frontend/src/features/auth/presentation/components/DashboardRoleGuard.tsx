"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@/features/auth/domain/entities/User";
import {
  canAccessDashboardPath,
  getDefaultDashboardPath,
} from "@/features/auth/domain/navigation/roleNavigation";
import { TwoFactorSettings } from "@/features/auth/presentation/components/TwoFactorSettings";
import { useAuth } from "@/features/auth/presentation/hooks/useAuth";

export function resolveUnauthorizedDashboardRedirect(
  user: User | null,
  pathname: string,
): string | null {
  if (!user) {
    return null;
  }

  if (canAccessDashboardPath(user.role, pathname)) {
    return null;
  }

  return getDefaultDashboardPath(user.role);
}

export interface DashboardRoleGuardViewProps {
  redirectTarget: string | null;
  children: React.ReactNode;
}

export function DashboardRoleGuardView({
  redirectTarget,
  children,
}: DashboardRoleGuardViewProps) {
  const t = useJobBoardText();
  if (redirectTarget === null) {
    return <>{children}</>;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 py-16 text-center text-slate-700"
    >
      <p className="text-base font-bold text-slate-950">
        {t("Redirecting to your workspace…")}
      </p>
      <p className="text-sm text-slate-500">
        {t("Your account does not have access to this dashboard section.")}
      </p>
      <Link
        href={redirectTarget}
        prefetch={false}
        className="mt-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800"
      >
        {t("Continue to workspace")}
      </Link>
    </div>
  );
}

export function DashboardRoleGuard({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const t = useJobBoardText();
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, isLoading, loadUser } = useAuth({ autoLoad: true });
  const redirectTarget = resolveUnauthorizedDashboardRedirect(user, pathname);

  useEffect(() => {
    if (redirectTarget !== null) {
      router.replace(redirectTarget);
    } else if (status === "guest") {
      const next = encodeURIComponent(pathname + window.location.search);
      router.replace(`/login?next=${next}`);
    }
  }, [pathname, redirectTarget, router, status]);

  if (user === null) {
    if (status === "unavailable") {
      return (
        <div className="px-6 py-16 text-center text-slate-700">
          <p role="alert">{t("Your session could not be checked.")}</p>
          <button type="button" onClick={() => void loadUser()} className="mt-3 font-bold text-emerald-700">
            {t("Try again")}
          </button>
        </div>
      );
    }

    return (
      <p role="status" className="px-6 py-16 text-center text-slate-700">
        {isLoading ? t("Checking your session…") : t("Redirecting to sign in…")}
      </p>
    );
  }

  if (user.twoFactorSetupRequired) {
    return (
      <main className="mx-auto w-full max-w-xl px-5 py-10 text-slate-950">
        <h1 className="text-2xl font-bold">{t("Protect your admin account")}</h1>
        <p className="mt-2 text-sm text-slate-700">{t("Admins need two-factor sign-in. Set it up once to open the admin area.")}</p>
        <div className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
          <TwoFactorSettings />
        </div>
      </main>
    );
  }

  return (
    <DashboardRoleGuardView redirectTarget={redirectTarget}>
      {children}
    </DashboardRoleGuardView>
  );
}
