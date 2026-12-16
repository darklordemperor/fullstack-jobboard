import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Home from "@/app/page";
import Login from "@/app/(auth)/login/page";
import Register from "@/app/(auth)/register/page";
import ForgotPassword from "@/app/(auth)/forgot-password/page";
import AuthLayout from "@/app/(auth)/layout";
import JobsLayout from "@/app/jobs/layout";
import JobNotFound from "@/app/jobs/[id]/not-found";
import DashboardLayout from "@/app/(dashboard)/layout";
import { DashboardRoleGuard } from "@/features/auth/presentation/components/DashboardRoleGuard";
import AdminAppeals from "@/app/(dashboard)/admin/moderation-appeals/page";
import EmployerAppeals from "@/app/(dashboard)/employer/moderation-appeals/page";
import Audit from "@/app/(dashboard)/admin/audit-log/page";
import Hiring from "@/app/(dashboard)/employer/jobs/hiring-report/page";
import CandidateMessages from "@/app/(dashboard)/jobseeker/messages/page";
import EmployerMessages from "@/app/(dashboard)/employer/messages/page";
import EmployerDetail from "@/app/(dashboard)/employer/applications/[id]/page";
import CandidateDetail from "@/app/(dashboard)/jobseeker/applications/[id]/page";
import { redirect } from "next/navigation";

vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({}) }));

it("redirects the landing page to public jobs", () => {
  Home();
  expect(redirect).toHaveBeenCalledWith("/jobs");
});

it.each([Login, Register])("forwards a single return path and ignores ambiguous duplicates", async (page) => {
  const open = (next: string | string[]) => page({ params: Promise.resolve({}), searchParams: Promise.resolve({ next }) });
  expect((await open("/jobs")).props.nextPath).toBe("/jobs");
  expect((await open(["/jobs", "/login"])).props.nextPath).toBeUndefined();
});

it("exposes password recovery and a route back from missing listings", async () => {
  expect(renderToStaticMarkup(<ForgotPassword />)).toContain("Forgot your password?");
  expect(renderToStaticMarkup(await JobNotFound())).toContain('href="/jobs"');
});

it.each([AuthLayout, JobsLayout])("renders the language selector around page content", async (layout) => {
  const html = renderToStaticMarkup(await layout({ children: "Page content" }));
  expect(html).toContain("Page content");
  expect(html).toContain("Switch to Thai");
  expect(html.match(/name="language"/g)).toHaveLength(1);
});

it("places protected page content inside the dashboard role guard", () => {
  const guard = DashboardLayout({ children: "Protected" }).props.children[2].props.children;
  expect(guard.type).toBe(DashboardRoleGuard);
  expect(guard.props.children).toBe("Protected");
});

it("selects the inbox and moderation permissions for each role", () => {
  expect(EmployerMessages().props.role).toBe("employer");
  expect(CandidateMessages().props.role).toBe("jobseeker");
  expect(AdminAppeals().props.admin).toBe(true);
  expect(EmployerAppeals().props.admin).toBe(false);
});

it("exposes the audit dashboard link and workspace hiring report", () => {
  expect(renderToStaticMarkup(<Audit />)).toContain('href="/admin/dashboard"');
  expect(renderToStaticMarkup(<Hiring />)).toContain("Workspace hiring report");
});

it("passes the application ID, viewer and candidate return filter to detail views", async () => {
  const props = { params: Promise.resolve({ id: "17" }), searchParams: Promise.resolve({ status: "reviewing" }) };
  expect((await EmployerDetail(props)).props).toMatchObject({ applicationId: 17, viewerRole: "employer" });
  expect((await CandidateDetail(props)).props).toMatchObject({
    applicationId: 17, viewerRole: "jobseeker", candidateBackHref: "/jobseeker/applications?status=reviewing",
  });
});
