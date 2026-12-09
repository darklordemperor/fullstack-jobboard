// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { dashboardApi } from "./dashboardTestApi";
import type { JobApplicationPage } from "@/features/applications/domain/entities/JobApplication";
import type { InterviewPage, InterviewStatus } from "@/features/interviews/domain/entities/Interview";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "42" }), useSearchParams: () => new URLSearchParams(window.location.search) }));
const pages = import.meta.glob<{ default: ComponentType }>("../src/app/**/page.tsx");
async function open(route: string) {
  window.history.replaceState(null, "", "/" + route);
  const { default: Page } = await pages["../src/app/(dashboard)/" + route + "/page.tsx"]();
  await act(async () => { render(<Page />); });
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.sessionStorage.clear(); });

const lists = [
  ["employer/jobs", "/employer/job-listings", "Filter job listings by status", "closed", "status"],
  ["employer/interviews", "/employer/interviews", "Filter interviews by status", "confirmed", "status"],
  ["jobseeker/interviews", "/jobseeker/interviews", "Filter interviews by status", "declined", "status"],
  ["admin/dashboard", "/admin/users", "Filter users by role", "employer", "role"],
  ["dashboard/notifications", "/notifications", "Notification type", "application_status_changed", "type"],
  ["admin/listing-reports", "/admin/job-listing-reports", "Report status", "reviewed", "status"],
] as const;
it.each(lists)("paginates %s and resets to the first page when filters change", async (route, endpoint, label, value, key) => {
  const requests = dashboardApi({ respond(req, result) {
    if (req.url.endsWith(endpoint)) {
      const data = (result as { data: { pagination: { currentPage: number; lastPage: number; total: number } } }).data;
      Object.assign(data.pagination, { lastPage: 3, total: 35, currentPage: Number(req.params.page ?? 1) });
    }
    return result;
  } });
  await open(route);
  const next = await screen.findByRole("button", { name: "Next" });
  fireEvent.click(next);
  await waitFor(() => expect(requests.some(r => r.url.endsWith(endpoint) && r.params.page === 2)).toBe(true));
  fireEvent.click(await screen.findByRole("button", { name: "Previous" }));
  await waitFor(() => expect(requests.filter(r => r.url.endsWith(endpoint)).at(-1)?.params.page).toBe(1));
  fireEvent.change(screen.getByLabelText(new RegExp(label)), { target: { value } });
  await waitFor(() => expect(requests.filter(r => r.url.endsWith(endpoint)).at(-1)?.params).toMatchObject({ page: 1, [key]: value }));
});

it.each(["employer/interviews","jobseeker/interviews"])("shows cancelled, confirmed and completed interview history on %s", async route => {
  dashboardApi({ respond(req, body) {
    if (req.url.endsWith("/interviews")) {
      const data = (body as { data: InterviewPage }).data;
      const entry = data.items[0];
      const statuses: InterviewStatus[] = ["scheduled","confirmed","completed","cancelled","declined","no_show"];
      data.items = statuses.map((status, i) => ({ ...entry, id: i + 1, status, notes: i % 2 ? null : "Bring your portfolio",
        previousSlot: null, rescheduleProposal: null, canCandidateRespond: i === 0, canRecordOutcome: true }));
    }
    return body;
  } });
  await open(route);
  expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(1);
  if (route.startsWith("employer")) {
    expect(screen.getByText("Private interview feedback")).toBeTruthy();
    fireEvent.click(screen.getAllByText("Reschedule")[0]);
    expect(screen.getByText("Save new schedule")).toBeTruthy();
  } else {
    fireEvent.click(screen.getByRole("button", { name: /request.*reschedule/i }));
    expect(screen.getByRole("button", { name: "Send reschedule request" })).toBeTruthy();
  }
});

it("renders the status and available actions for each candidate application", async () => {
  dashboardApi({ respond(req, body) {
    if (req.url.endsWith("/jobseeker/applications")) {
      const data = (body as { data: JobApplicationPage }).data;
      const row = data.items[0];
      const statuses = ["submitted","reviewing","shortlisted","hired","rejected","withdrawn"] as const;
      data.items = statuses.map((status,i) => ({ ...row, status, id: i + 1, offer: null,
        resume: { available: false, originalName: null, size: null }, jobListing: { ...row.jobListing, title: "Role " + status } }));
    }
    return body;
  } });
  await open("jobseeker/applications");
  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.getAllByRole("button", { name: "Withdraw application" })).toHaveLength(3);
});

it.each(["admin/dashboard","employer/jobs/hiring-report"])("exports %s as a CSV and releases the download URL", async route => {
  dashboardApi();
  const create = vi.fn(() => "blob:test");
  const revoke = vi.fn();
  Object.defineProperties(URL, { createObjectURL: { configurable: true, value: create }, revokeObjectURL: { configurable: true, value: revoke } });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await open(route);
  fireEvent.click(screen.getByRole("button", { name: /CSV/ }));
  expect(click).toHaveBeenCalledOnce();
  expect(create.mock.calls.length).toBe(1);
  await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:test"), { timeout: 2500 });
});

it("exports the per-listing report using the applied date range and counts", async () => {
  const endpoint = "/api/v1/employer/job-listings/42/hiring-report";
  dashboardApi({ respond(request, body) {
    if (request.url === endpoint) {
      const report = (body as { data: { from: string; to: string; listing: { id: number }; stages: { applications: number } } }).data;
      report.listing.id = 42;
      report.from = String(request.params.from ?? "");
      report.to = String(request.params.to ?? "");
      report.stages.applications = request.params.from ? 7 : 30;
    }
    return body;
  } });
  const create = vi.fn<(blob: Blob) => string>(() => "blob:listing");
  Object.defineProperties(URL, { createObjectURL: { configurable: true, value: create }, revokeObjectURL: { configurable: true, value: vi.fn() } });
  let filename: string | undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { filename = this.download; });
  await open("employer/jobs/[id]/hiring-report");
  await screen.findByRole("button", { name: "Download CSV" });
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-12" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-19" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply dates" }));
  fireEvent.click(await screen.findByRole("button", { name: "Download CSV" }));

  expect(filename).toBe("job-42-hiring-report.csv");
  const csv = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(create.mock.calls[0][0]);
  });
  expect(csv).toContain("Listing ID,42,");
  expect(csv).toContain("From,2026-01-12,Asia/Bangkok\r\nTo,2026-01-19,Asia/Bangkok\r\nApplications,7,applicants");
});
