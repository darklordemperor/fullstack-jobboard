import type { UserRole } from "../entities/User";

export interface DashboardNavItem {
  label: string;
  href: string;
  matchPrefixes: readonly string[];
}

const DEFAULT_DASHBOARD_PATHS: Record<UserRole, string> = {
  admin: "/admin/dashboard",
  employer: "/employer/jobs",
  jobseeker: "/jobseeker/browse",
};

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  employer: "Employer",
  jobseeker: "Jobseeker",
};

const ROLE_ALLOWED_PREFIXES: Record<UserRole, string> = {
  admin: "/admin",
  employer: "/employer",
  jobseeker: "/jobseeker",
};

const ROLE_NAVIGATION_ITEMS: Record<UserRole, readonly DashboardNavItem[]> = {
  admin: [
    {
      label: "Dashboard",
      href: "/admin/dashboard",
      matchPrefixes: ["/admin/dashboard"],
    },
    { label: "Activity", href: "/admin/activity", matchPrefixes: ["/admin/activity"] },
    {
      label: "Listing reports",
      href: "/admin/listing-reports",
      matchPrefixes: ["/admin/listing-reports"],
    },
    {
      label: "Operations",
      href: "/admin/operations",
      matchPrefixes: ["/admin/operations"],
    },
    {
      label: "Audit log",
      href: "/admin/audit-log",
      matchPrefixes: ["/admin/audit-log"],
    },
    { label: "People", href: "/dashboard/people", matchPrefixes: ["/dashboard/people"] },
    { label: "Moderation appeals", href: "/admin/moderation-appeals", matchPrefixes: ["/admin/moderation-appeals"] },
  ],
  employer: [
    {
      label: "Job listings",
      href: "/employer/jobs",
      matchPrefixes: ["/employer/jobs", "/employer/applications"],
    },
    {
      label: "Interviews",
      href: "/employer/interviews",
      matchPrefixes: ["/employer/interviews"],
    },
    {
      label: "Recruiting team",
      href: "/employer/team",
      matchPrefixes: ["/employer/team"],
    },
    {
      label: "Company profile",
      href: "/employer/company-profile",
      matchPrefixes: ["/employer/company-profile"],
    },
    { label: "People", href: "/dashboard/people", matchPrefixes: ["/dashboard/people"] },
    { label: "Messages", href: "/employer/messages", matchPrefixes: ["/employer/messages"] },
    { label: "Moderation appeals", href: "/employer/moderation-appeals", matchPrefixes: ["/employer/moderation-appeals"] },
  ],
  jobseeker: [
    {
      label: "Browse jobs",
      href: "/jobseeker/browse",
      matchPrefixes: ["/jobseeker/browse"],
    },
    {
      label: "Saved searches",
      href: "/jobseeker/saved-searches",
      matchPrefixes: ["/jobseeker/saved-searches"],
    },
    {
      label: "My applications",
      href: "/jobseeker/applications",
      matchPrefixes: ["/jobseeker/applications"],
    },
    {
      label: "Resume library",
      href: "/jobseeker/resumes",
      matchPrefixes: ["/jobseeker/resumes"],
    },
    {
      label: "Career profile",
      href: "/jobseeker/career-profile",
      matchPrefixes: ["/jobseeker/career-profile"],
    },
    {
      label: "My interviews",
      href: "/jobseeker/interviews",
      matchPrefixes: ["/jobseeker/interviews"],
    },
    { label: "People", href: "/dashboard/people", matchPrefixes: ["/dashboard/people"] },
    { label: "Messages", href: "/jobseeker/messages", matchPrefixes: ["/jobseeker/messages"] },
  ],
};

export function getDefaultDashboardPath(role: UserRole): string {
  return DEFAULT_DASHBOARD_PATHS[role];
}

export function getRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role];
}

export function getRoleNavigationItems(
  role: UserRole,
): readonly DashboardNavItem[] {
  return ROLE_NAVIGATION_ITEMS[role];
}

export function inferRoleFromPathname(pathname: string): UserRole | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return "admin";
  }
  if (pathname === "/employer" || pathname.startsWith("/employer/")) {
    return "employer";
  }
  if (pathname === "/jobseeker" || pathname.startsWith("/jobseeker/")) {
    return "jobseeker";
  }
  return null;
}

export function canAccessDashboardPath(
  role: UserRole,
  pathname: string,
): boolean {
  if (pathname === "/dashboard/notifications" || pathname === "/dashboard/sessions" || /^\/dashboard\/people(\/\d+)?$/.test(pathname)) return true;
  const allowedPrefix = ROLE_ALLOWED_PREFIXES[role];
  return (
    pathname === allowedPrefix || pathname.startsWith(`${allowedPrefix}/`)
  );
}

export function isNavItemActive(
  item: DashboardNavItem,
  pathname: string,
): boolean {
  return item.matchPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Following a company asks a guest to sign in and then returns to its public page. */
const publicCompanyPath = /^\/jobs\/companies\/\d+$/;

export function resolvePostAuthRedirect(
  role: UserRole,
  nextParam?: string | null,
): string {
  if (nextParam === "/team-invitation") return nextParam;

  if (
    typeof nextParam === "string" &&
    nextParam.startsWith("/") &&
    !nextParam.startsWith("//")
  ) {
    const origin = "https://jobboard.invalid";
    const target = URL.canParse(nextParam, origin) ? new URL(nextParam, origin) : null;
    if (target?.origin === origin && (canAccessDashboardPath(role, target.pathname) || publicCompanyPath.test(target.pathname))) {
      return target.pathname + target.search + target.hash;
    }
  }

  return getDefaultDashboardPath(role);
}
