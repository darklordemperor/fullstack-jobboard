// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { dashboardApi } from "./dashboardTestApi";
import { ApplicationMessages } from "@/features/applications/presentation/components/ApplicationMessages";

const pages = import.meta.glob<{ default: ComponentType }>("../src/app/**/page.tsx");
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "42" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

async function visit(route: string) {
  window.history.replaceState(null, "", "/" + route);
  const { default: Page } = await pages["../src/app/(dashboard)/" + route + "/page.tsx"]();
  render(<Page />);
}
type Row = Record<string, unknown>;
function collection(body: unknown) {
  return (body as { data: { items: Row[]; pagination: { lastPage: number } } }).data;
}
function change(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

it("recovers a failed template draft, then replaces the form twice", async () => {
  let count = 0;
  dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/templates")) return { data: { items: [{ id: 17, name: "Support" }] } };
      if (url.endsWith("/templates/17")) {
        if (++count === 1) throw new Error("unavailable");
        Object.assign((body as { data: Row }).data, { title: "Support " + count });
      }
      return body;
    },
  });
  await visit("employer/jobs/new");
  await screen.findByText("Support");
  change(screen.getByLabelText("Job listing template"), "17");
  const load = () => fireEvent.click(screen.getByText("Replace form with template"));
  load();
  await screen.findByText(/templates could not be loaded/);
  for (const version of [2, 3]) {
    load();
    expect(await screen.findByDisplayValue("Support " + version)).toBeTruthy();
  }
});

it("keeps the job editor available when listing templates fail", async () => {
  dashboardApi({
    respond() {
      throw new Error("offline");
    },
  });
  await visit("employer/jobs/new");
  await screen.findByText(/templates could not be loaded/);
  expect(screen.getByText("Save draft")).toBeTruthy();
});

it("shows different listing states and clears search and filters", async () => {
  dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/job-listings")) {
        const data = collection(body);
        data.items = ["draft", "closed", "published"].map((status, i) => ({
          ...data.items[0],
          id: i + 1,
          title: "Opening " + i,
          status,
          applicationsCount: i,
          publishedAt: null,
          shortlistedCount: i,
          hiringTarget: null,
          hiredCount: i,
        }));
      }
      return body;
    },
  });
  await visit("employer/jobs");
  await screen.findByText("Opening 0");
  change(screen.getByLabelText("Search owned job listings"), "Opening");
  await screen.findByText(/matching "Opening"/);
  fireEvent.click(screen.getByText("Clear"));
  const select = screen.getByLabelText("Filter job listings by status");
  for (const value of ["draft", "draft", ""]) change(select, value);
  expect(await screen.findByText("Opening 2")).toBeTruthy();
});

it("shows all applicant stages, handles withdrawal conflicts and changes pages", async () => {
  const requests = dashboardApi({
    failWrites: () => ({ message: "Review again", errors: { offer: ["Stale offer"] } }),
    respond({ url }, body) {
      if (url.endsWith("/42/applications")) {
        const data = collection(body);
        data.pagination.lastPage = 2;
        data.items = ["hired", "rejected", "withdrawn", "reviewing", "shortlisted", "submitted"].map((status, i) => ({
          ...data.items[0],
          id: 10 + i,
          status,
          applicant: { ...(data.items[0].applicant as Row), name: "Candidate " + i },
          resume: { available: false, scanStatus: i ? "pending" : null },
          offer: i === 4 ? data.items[0].offer : null,
        }));
      }
      return body;
    },
  });
  await visit("employer/jobs/[id]/applicants");
  await screen.findAllByText("Candidate 0");
  fireEvent.click(screen.getAllByText("Withdraw offer")[0]);
  const dialog = await screen.findByRole("dialog");
  await act(async () => {
    (dialog as HTMLDialogElement).close("confirm");
  });
  await waitFor(() => expect(requests.some((r) => r.method !== "get")).toBe(true));
  const nav = within(await screen.findByLabelText("Applicant pages"));
  fireEvent.click(nav.getByText("Next"));
  await waitFor(() => expect(requests.some((r) => Number(r.params.page) === 2)).toBe(true));
  fireEvent.click(await screen.findByText("Previous"));
  for (const value of ["reviewing", "reviewing", ""])
    change(screen.getByLabelText("Filter applications by status"), value);
  expect(await screen.findAllByText("Candidate 5")).toBeTruthy();
});

it("browses both directions in a message thread", async () => {
  const requests = dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/messages")) collection(body).pagination.lastPage = 2;
      return body;
    },
  });
  render(<ApplicationMessages applicationId={42} />);
  fireEvent.click(await screen.findByText("Older messages"));
  await waitFor(() => expect(requests.length).toBeGreaterThan(1));
  fireEvent.click(screen.getByText("Newer messages"));
  await waitFor(() => expect(requests.length).toBeGreaterThan(2));
});

it("rechecks moderation after a failed refresh", async () => {
  let tries = 0;
  dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/job-listings/42")) {
        if (++tries === 2) throw new Error("offline");
        const data = (body as { data: Row }).data;
        Object.assign(data, {
          status: "closed",
          moderationHidden: true,
          moderation: { ...(data.moderation as Row), status: "pending", reviewedAt: null },
        });
      }
      return body;
    },
  });
  await visit("employer/jobs/[id]/edit");
  const refresh = await screen.findByText("Check review status");
  fireEvent.click(refresh);
  await screen.findByText(/Review status could not be updated/);
  fireEvent.click(refresh);
  await waitFor(() => expect(screen.queryByText(/Review status could not be updated/)).toBeNull());
});

it("reports an unavailable moderation queue", async () => {
  dashboardApi({
    respond() {
      throw new Error("offline");
    },
  });
  await visit("admin/moderation-triage");
  expect(await screen.findByText("The moderation queue could not be loaded.")).toBeTruthy();
});

it("clears an appeal assignment and its deadline", async () => {
  const requests = dashboardApi({
    respond({ url }, body) {
      if (url.includes("moderation-triage?")) {
        const data = collection(body);
        Object.assign(data.items[0], { kind: "appeal", reviewerId: null, dueOn: null, title: "Closed vacancy" });
      }
      return body;
    },
  });
  await visit("admin/moderation-triage");
  await screen.findByText(/Closed vacancy/);
  fireEvent.click(screen.getByText("Save assignment"));
  await waitFor(() =>
    expect(requests.find((r) => r.method === "put")?.body).toMatchObject({ dueOn: null, reviewerId: null }),
  );
});

it("enables outcomes after the confirmed interview ends and clears the filter", async () => {
  dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/interviews")) {
        const item = collection(body).items[0];
        Object.assign(item, {
          status: "confirmed",
          endsAt: "2025-01-01T00:00:00Z",
          canRecordOutcome: false,
          rescheduleProposal: { ...(item.rescheduleProposal as Row), status: "declined" },
        });
      }
      return body;
    },
  });
  await visit("employer/interviews");
  await screen.findByText("Mark completed");
  for (const value of ["confirmed", "confirmed", ""])
    change(screen.getByLabelText("Filter interviews by status"), value);
  expect(await screen.findByText("Mark no-show")).toBeTruthy();
});

it.each([true, false])("shows report revision details for reviewed state %s", async (reviewed) => {
  dashboardApi({
    respond({ url }, body) {
      if (url.includes("/job-listing-reports/42")) {
        const data = (
          body as { data: { report: Row; revision: { status: string; snapshot: Row }; history: { items: Row[] } } }
        ).data;
        Object.assign(data, { canRestore: false });
        Object.assign(data.report, {
          reviewedAt: reviewed ? "2026-01-01" : null,
          moderationHidden: !reviewed,
          reportedDescription: "Same",
          currentDescription: "Same",
          listingTitle: "Flagged role",
        });
        data.revision.status = "approved";
        Object.assign(data.revision.snapshot, {
          hiringTarget: null,
          applicationDeadline: null,
          screeningQuestions: [
            { prompt: "Portfolio", required: true },
            { prompt: "Location", required: false },
          ],
        });
        data.history.items[0].reportId = 88;
      }
      return body;
    },
  });
  await visit("admin/listing-reports/[id]");
  await screen.findByText("Flagged role");
  expect(screen.getByText(/Portfolio/)).toBeTruthy();
  expect(screen.queryByText("This report has been reviewed.") !== null).toBe(reviewed);
});

it("retries notification history and changes delivery filters", async () => {
  let tries = 0;
  const calls = dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/deferred")) {
        if (++tries === 1) throw new Error("offline");
        return { data: { items: [], page: 1, lastPage: 2 } };
      }
      return body;
    },
  });
  await visit("dashboard/notifications");
  const channel = await screen.findByLabelText("All channels");
  const details = channel.closest("details")!;
  details.open = true;
  fireEvent.click(await screen.findByText("Retry"));
  await screen.findByText(/Refresh.*1\/2/);
  change(channel, "email");
  await waitFor(() => expect(calls.some((r) => r.params.channel === "email")).toBe(true));
  details.open = false;
});

it.each(["Confirm attendance", "Decline interview"])("follows an interview link through %s", async (action) => {
  const calls = dashboardApi({
    respond({ url }, body) {
      if (url.endsWith("/interviews")) {
        Object.assign(collection(body).items[0], {
          id: 45,
          status: "scheduled",
          location: "https://example.test/meeting",
          rescheduleProposal: null,
        });
      }
      return body;
    },
  });
  window.history.replaceState(null, "", "/jobseeker/interviews?status=scheduled&page=-1#interview-45");
  const { default: Page } = await pages["../src/app/(dashboard)/jobseeker/interviews/page.tsx"]();
  render(<Page />);
  fireEvent.click(await screen.findByRole("button", { name: action }));
  if (action === "Decline interview") {
    const dialog = await screen.findByRole("dialog");
    await act(async () => {
      (dialog as HTMLDialogElement).close("confirm");
    });
  }
  await waitFor(() => expect(calls.some((r) => r.method !== "get")).toBe(true));
  const target = action === "Confirm attendance" ? "confirmed" : "declined";
  await waitFor(() => expect(calls.some((r) => r.params.status === target)).toBe(true));
  for (const value of [target, ""]) change(screen.getByLabelText("Filter interviews by status"), value);
  expect(await screen.findByRole("button", { name: action })).toBeTruthy();
});
