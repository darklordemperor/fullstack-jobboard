"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { JobBoardIcon, type JobBoardIconName } from "@/components/ui/JobBoardIcon";
import { useJobseekerApplicationsStore } from "@/features/applications/presentation/store/jobseekerApplicationsStore";
import type { User } from "@/features/auth/domain/entities/User";
import {
  getDefaultDashboardPath,
  getRoleLabel,
  getRoleNavigationItems,
  inferRoleFromPathname,
  isNavItemActive,
} from "@/features/auth/domain/navigation/roleNavigation";
import { AccountSettingsDialog } from "@/features/auth/presentation/components/AccountSettingsDialog";
import { useAuth } from "@/features/auth/presentation/hooks/useAuth";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import { useSavedJobsStore } from "@/features/jobs/presentation/store/savedJobsStore";
import { NotificationCenterDropdown } from "@/features/notifications/presentation/components/NotificationCenterDropdown";
import { useNotificationsStore } from "@/features/notifications/presentation/store/notificationsStore";
import { selectRecruitingWorkspace, type RecruitingWorkspaceSelection } from "@/infrastructure/http/recruitingWorkspace";
import { JobSearchLanguagePicker } from "@/infrastructure/localization/JobSearchLanguagePicker";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";

const navigationIcons: Partial<Record<string, JobBoardIconName>> = {
  "/admin/moderation-appeals": "flag",
  "/employer/moderation-appeals": "flag",
  "/employer/messages": "mail",
  "/jobseeker/messages": "mail",
  "/admin/dashboard": "dashboard",
  "/admin/listing-reports": "flag",
  "/admin/operations": "operations",
  "/employer/jobs": "briefcase",
  "/employer/interviews": "calendar",
  "/employer/team": "team",
  "/employer/company-profile": "building",
  "/jobseeker/browse": "search",
  "/jobseeker/saved-searches": "bookmark",
  "/jobseeker/applications": "application",
  "/jobseeker/resumes": "resume",
  "/jobseeker/career-profile": "profile",
  "/dashboard/people": "team",
  "/jobseeker/interviews": "calendar",
};

export interface SessionNavigationRouter {
  replace: (href: string) => void;
  refresh: () => void;
}

export async function performDashboardSignOut(
  logout: () => Promise<void>,
  router: SessionNavigationRouter,
  onAfterSignOut?: () => void,
): Promise<void> {
  await logout();
  onAfterSignOut?.();
  router.replace("/login");
  router.refresh();
}

export interface DashboardSessionHeaderViewProps {
  pathname: string;
  user: User | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  workspace?: RecruitingWorkspaceSelection | null;
  onOpenSettings?: () => void;
  onSignOut: () => void | Promise<void>;
}

export function DashboardSessionHeaderView({
  pathname,
  user,
  isLoading,
  isLoggingOut,
  workspace,
  onOpenSettings,
  onSignOut,
}: DashboardSessionHeaderViewProps) {
  const language = useJobSearchLanguage();
  const t = (message: string) => jobSearchText(language, message);
  const activeRole =
    user?.role ?? inferRoleFromPathname(pathname) ?? "jobseeker";
  const navItems = getRoleNavigationItems(activeRole).filter((item) => {
    if (!workspace) return true;
    if (item.href === "/employer/moderation-appeals") return workspace.manageListings;
    if (item.href === "/employer/messages" || item.href === "/employer/interviews") return workspace.manageApplications;
    return true;
  });
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navigation.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current) return;
    const bounds = nav.getBoundingClientRect();
    const link = current.getBoundingClientRect();
    if (link.left < bounds.left || link.right > bounds.right) {
      nav.scrollLeft += link.left - bounds.left - (bounds.width - link.width) / 2;
    }
  }, [pathname, language, activeRole]);

  const homeHref = getDefaultDashboardPath(activeRole);
  const roleLabel = getRoleLabel(activeRole);

  return (
    <header className="relative border-b border-slate-800 bg-brand-surface px-3 pt-3 text-white sm:px-8 lg:px-10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-2">
        <div className="contents">
          <Link
            href={homeHref}
            prefetch={false}
            className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-white transition hover:text-emerald-300"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-500 text-slate-950">
              <JobBoardIcon name="jobboard" className="size-5" />
            </span>
            <span className="max-sm:sr-only">JobBoard</span>
            <span className="hidden sm:inline rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              {t(roleLabel)}
            </span>
          </Link>

          <nav ref={navigation} aria-label={t("Workspace navigation")} className="order-last w-full overflow-x-auto overscroll-x-contain border-t border-white/15 py-2">
            <ul className="flex w-max items-center gap-1 whitespace-nowrap text-sm font-medium">
              {navItems.map((item) => {
                const active = isNavItemActive(item, pathname);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                        active
                          ? "bg-emerald-500 text-slate-950"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <JobBoardIcon name={navigationIcons[item.href] ?? "briefcase"} />
                      {t(item.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-xs sm:gap-3 sm:text-sm">
          {workspace && activeRole === "employer" ? (
            <Link href="/employer/team" className="max-w-56 rounded-md border border-white/20 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-white/10 [overflow-wrap:anywhere]">
              {t("Workspace")} · {workspace.ownerName}
            </Link>
          ) : null}
          {isLoading && !user ? (
            <div
              aria-label={t("Loading active user session")}
              className="h-5 w-28 rounded motion-safe:animate-pulse bg-white/10"
            />
          ) : user ? (
            <>
              <div className="hidden truncate text-right md:block md:max-w-48">
                <p className="truncate font-semibold text-slate-100">
                  {user.name}
                </p>
                <p className="hidden truncate text-xs text-slate-400 sm:block">
                  {user.email}
                </p>
              </div>
              {onOpenSettings ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-md border border-white/20 px-2 py-1.5 sm:px-3 text-xs font-semibold text-slate-100 transition hover:bg-white/10 sm:text-sm"
                >
                  <JobBoardIcon name="settings" />
                  <span className="max-lg:sr-only">{t("Account settings")}</span>
                </button>
              ) : null}
              <NotificationCenterDropdown sharedWorkspace={Boolean(workspace)} />
              <JobSearchLanguagePicker language={language} account />
            </>
          ) : null}

          <button
            type="button"
            onClick={onSignOut}
            disabled={isLoggingOut}
            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-md border border-white/20 px-2 py-1.5 sm:px-3 text-xs font-semibold text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <JobBoardIcon name="logout" />
            <span className="max-lg:sr-only">{t(isLoggingOut ? "Signing out…" : "Sign out")}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function DashboardSessionHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isLoggingOut, updateProfile, logout } = useAuth({
    autoLoad: true,
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const workspace = useRecruitingWorkspace();

  return (
    <>
      <DashboardSessionHeaderView
        pathname={pathname}
        user={user}
        isLoading={isLoading}
        isLoggingOut={isLoggingOut}
        workspace={user?.role === "employer" ? workspace : null}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onSignOut={() =>
          performDashboardSignOut(logout, router, () => {
            selectRecruitingWorkspace(null);
            useSavedJobsStore.getState().resetSavedJobs();
            useJobseekerApplicationsStore
              .getState()
              .resetJobseekerApplications();
            useNotificationsStore.getState().resetNotifications();
          })
        }
      />
      {user ? (
        <AccountSettingsDialog
          key={`${user.id}-${isSettingsOpen ? "open" : "closed"}`}
          isOpen={isSettingsOpen}
          user={user}
          onUpdateProfile={updateProfile}
          onClose={() => setIsSettingsOpen(false)}
        />
      ) : null}
    </>
  );
}
