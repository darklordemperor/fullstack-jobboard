// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, expect, it, vi } from "vitest";
import EmployerJobs from "@/app/(dashboard)/employer/jobs/page";
import EmployerApplicants from "@/app/(dashboard)/employer/jobs/[id]/applicants/page";
import AdminDashboardPage from "@/app/(dashboard)/admin/dashboard/page";
import AssignedMessagePage from "@/app/(dashboard)/employer/messages/[owner]/[application]/page";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";
import type { AdminDashboard, AdminUserPage } from "@/features/admin/domain/entities/AdminDashboard";
import { dashboardApi } from "./dashboardTestApi";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "42" }) }));
afterEach(() => { cleanup(); window.sessionStorage.clear(); vi.restoreAllMocks(); });

it.each([true,false])("applies listing and applicant permissions independently for manageListings=%s", async manageListings => {
  dashboardApi();
  selectRecruitingWorkspace({ ownerId: 7, ownerName: "Team", manageListings, manageApplications: !manageListings });
  render(<EmployerJobs />);
  await screen.findByText("Senior Backend Engineer");
  expect(Boolean(screen.queryByRole("button", { name: "Publish" }))).toBe(manageListings);
  expect(Boolean(screen.queryByRole("link", { name: "Workspace hiring report" }))).toBe(!manageListings);
});
it.each(["unknown owner","read only","invalid application","offline"])("blocks an assigned conversation with %s", async reason => {
  dashboardApi({ respond(_, body) {
    if (reason === "offline") throw new Error("Disconnected");
    return { data: { ...(body as { data: object }).data, workspaces: [
      { ownerId: 7, ownerName: "Team", manageApplications: reason !== "read only", manageListings: false },
    ] } };
  } });
  const params = Promise.resolve({ owner: reason === "unknown owner" ? "0" : "7", application: reason === "invalid application" ? "invalid" : "73" });
  await act(async () => { render(<Suspense><AssignedMessagePage params={params} /></Suspense>); });
  await screen.findByText("This conversation is unavailable in this workspace.");
});

it.each([false, true])("updates the applicant stage with server rejection=%s", async failWrites => {
  const calls = dashboardApi({ failWrites });
  render(<EmployerApplicants />);
  fireEvent.change(await screen.findByLabelText(/Update Jane Candidate application status/), { target: { value: "reviewing" } });
  await waitFor(() => expect(calls.some(r => r.method === "patch" && r.url.endsWith("/status"))).toBe(true));
  if (failWrites) await screen.findByText(/application status could not be updated/);
  else await waitFor(() => expect(calls.filter(r => r.url.endsWith("/applications")).length).toBeGreaterThan(1));
  fireEvent.click(screen.getByRole("button", { name: "Pipeline view" }));
  await screen.findByRole("region", { name: "Hiring pipeline" });
  fireEvent.click(screen.getByRole("button", { name: "Table view" }));
  expect(screen.queryByRole("region", { name: "Hiring pipeline" })).toBeNull();
});
it.each(["reactivate", "role"])("applies an admin directory %s change only after confirmation", async action => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  const calls = dashboardApi({ respond(req, body) {
    if (req.url.endsWith("/admin/users")) {
      const users = (body as { data: AdminUserPage }).data;
      users.items[0].role = "employer"; users.items[0].status = "suspended";
    }
    if (req.url.endsWith("/admin/dashboard")) {
      const data = (body as { data: AdminDashboard }).data;
      data.userDistribution = { employers: 0, jobseekers: 0 };
      data.stats.totalUsers.changePercent = null;
      data.stats.totalEmployers.changePercent = -5;
      data.stats.totalJobseekers.changePercent = 0;
    }
    return body;
  } });
  render(<AdminDashboardPage />);
  await screen.findByText("No employer or jobseeker accounts yet.");
  if (action === "reactivate") fireEvent.click(await screen.findByRole("button", { name: "Reactivate" }));
  else fireEvent.change(await screen.findByLabelText(/Change role for/), { target: { value: "jobseeker" } });
  const dialog = screen.getByRole("dialog") as HTMLDialogElement;
  expect(calls.some(r => r.method === "patch")).toBe(false);
  dialog.open = false; dialog.returnValue = "confirm"; fireEvent(dialog, new Event("close"));
  await waitFor(() => expect(calls.find(r => r.method === "patch")?.body).toMatchObject(action === "reactivate" ? { suspended: false } : { role: "jobseeker" }));
});
