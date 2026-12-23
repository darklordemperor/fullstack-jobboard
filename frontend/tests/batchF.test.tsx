// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
import { CandidateCalendar } from "@/features/jobs/presentation/components/CandidateCalendar";
import { BookmarkNotes } from "@/features/jobs/presentation/components/BookmarkNotes";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});
function openPanel(element: React.ReactElement) {
  // Opening the element fires its own toggle event. A second one would reload the panel mid-test.
  render(element).container.querySelector("details")!.open = true;
}
it("keeps calendar choices separate on a shared browser", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({
    data: {
      data: { items: [{ key: "a", start: "2027-04-01", minutes: 0, kind: "Interview", title: "Meet" }] },
    },
  });
  openPanel(<CandidateCalendar accountId={11} />);
  fireEvent.click((await screen.findAllByRole("checkbox"))[0]);
  cleanup();
  openPanel(<CandidateCalendar accountId={12} />);
  expect(((await screen.findAllByRole("checkbox"))[0] as HTMLInputElement).checked).toBe(true);
  cleanup();
  openPanel(<CandidateCalendar accountId={11} />);
  expect(((await screen.findAllByRole("checkbox"))[0] as HTMLInputElement).checked).toBe(false);
});
it("flushes the latest edit once when leaving during the debounce", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({
    data: { data: { items: [{ id: 7, title: "Writer", note: "old", priority: "low", version: "v1" }] } },
  });
  const put = vi.spyOn(apiClient, "put").mockResolvedValue({ data: { data: { version: "v2" } } });
  openPanel(<BookmarkNotes />);
  fireEvent.change(await screen.findByDisplayValue("old"), { target: { value: "last edit" } });
  window.dispatchEvent(new Event("pagehide"));
  cleanup();
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(put.mock.calls[0][1]).toMatchObject({ note: "last edit", version: "v1", mode: "draft" });
});
import {
  CompareOffers,
  ExtensionRequest,
  WeeklyGoals,
} from "@/features/applications/presentation/components/CandidatePlanning";
import { PoolConsent, TalentPool } from "@/features/applications/presentation/components/TalentPool";
import { Rebalance } from "@/features/employer/presentation/Rebalance";
const response = (data: unknown) => ({ data: { data } });
it("limits comparison to three pending offers and distinguishes listing details", async () => {
  const items = [1, 2, 3, 4].map((id) => ({
    id,
    title: "Job " + id,
    company: "ACME",
    terms: id === 1 ? "Benefits: Health" : id === 2 ? "Benefits:  \nLocation: Remote\n สวัสดิการ ： ประกัน  " : "Terms",
    location: "Bangkok",
    minimum: id === 1 ? 50000 : null,
    maximum: null,
    mode: "hybrid",
    currency: "THB",
    deadline: id === 2 ? "2027-01-01T00:00:00Z" : null,
  }));
  vi.spyOn(apiClient, "get").mockResolvedValue(response({ items }));
  openPanel(<CompareOffers />);
  const boxes = await screen.findAllByRole("checkbox");
  boxes.slice(0, 3).forEach((b) => fireEvent.click(b));
  expect((boxes[3] as HTMLInputElement).disabled).toBe(true);
  expect(screen.getByText("Health")).toBeTruthy();
  expect(screen.getByText("ประกัน")).toBeTruthy();
  expect(screen.getByText(/THB 50000/)).toBeTruthy();
  fireEvent.click(boxes[1]);
  fireEvent.click(boxes[3]);
  expect(screen.getAllByRole("link")).toHaveLength(3);
});
it("saves opt-in weekly targets", async () => {
  const data = {
    target: null,
    notify: false,
    weeks: [{ week: "2026-12-14", applications: 2, interviews: 1, offers: 0 }],
  };
  vi.spyOn(apiClient, "get").mockResolvedValue(response(data));
  const save = vi.spyOn(apiClient, "put").mockResolvedValue(response({ ...data, target: 6 }));
  openPanel(<WeeklyGoals />);
  fireEvent.change(await screen.findByRole("spinbutton"), { target: { value: "6" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Save goal"));
  expect(await screen.findByRole("progressbar")).toBeTruthy();
  expect(save).toHaveBeenCalledWith("/api/v1/jobseeker/goals", { target: 6, notify: true });
});
it.each([false, true])("requests or reviews a deadline change as employer %s", async (employer) => {
  const refresh = vi.fn();
  vi.spyOn(apiClient, "get").mockResolvedValue(
    response({ status: employer ? "requested" : null, until: employer ? "2027-01-01" : null }),
  );
  const save = vi.spyOn(apiClient, "post").mockResolvedValue(response({ status: "approved" }));
  openPanel(<ExtensionRequest offer="key" employer={employer} refresh={refresh} />);
  if (!employer) fireEvent.change(await screen.findByRole("combobox"), { target: { value: "7" } });
  fireEvent.click(await screen.findByText(employer ? "Approve extension" : "Request extension"));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(save).toHaveBeenCalledWith(
    "/api/v1/offers/key/extension",
    employer ? { decision: "approved" } : { days: 7 },
  );
});
it("joins and withdraws from a talent pool", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue(response({ expires: null }));
  vi.spyOn(apiClient, "post").mockResolvedValue(response({ expires: "2027-01-01" }));
  const remove = vi.spyOn(apiClient, "delete").mockResolvedValue(response({ expires: null }));
  render(<PoolConsent id={9} />);
  fireEvent.click(screen.getByText("Future opportunities"));
  fireEvent.click(await screen.findByText("Join talent pool"));
  fireEvent.click(await screen.findByText("Withdraw consent"));
  await screen.findByText("Join talent pool");
  expect(remove).toHaveBeenCalledWith("/api/v1/jobseeker/applications/9/talent");
});
it("filters members, saves notes and invites without sharing notes", async () => {
  const data = {
    items: [{ id: 2, name: "Applicant", skills: ["PHP"], tags: "", notes: "", expires: "2027-01-01" }],
    jobs: [{ id: 3, title: "Dev" }],
    lastPage: 2,
  };
  const get = vi.spyOn(apiClient, "get").mockResolvedValue(response(data));
  const save = vi.spyOn(apiClient, "put").mockResolvedValue(response({}));
  const invite = vi.spyOn(apiClient, "post").mockResolvedValue(response({}));
  openPanel(<TalentPool />);
  await screen.findByText("PHP");
  fireEvent.change(screen.getByLabelText("Skill"), { target: { value: "PHP" } });
  fireEvent.click(screen.getByText("Search pool"));
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith("/api/v1/employer/talent", {
      params: { skill: "PHP", experience: "", search: "", page: 1 },
    }),
  );
  await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
  fireEvent.change(screen.getByLabelText("Private team notes"), { target: { value: "private" } });
  fireEvent.click(screen.getByText("Save notes"));
  await screen.findByText("Notes saved");
  expect(save).toHaveBeenCalledWith("/api/v1/employer/talent/2", { notes: "private", tags: "" });
  fireEvent.change(screen.getByLabelText("Open job"), { target: { value: "3" } });
  fireEvent.click(screen.getByText("Invite to apply"));
  await screen.findByText("Invitation sent");
  expect(invite).toHaveBeenCalledWith("/api/v1/employer/talent/2/invite", { listing: 3 });
});
it("previews a skipped plan with the original exclusions", async () => {
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(Date.now() + 172800000);
  vi.spyOn(apiClient, "get").mockResolvedValue(
    response({
      items: [
        {
          id: 4,
          date,
          status: "skipped",
          moves: [],
          excluded: [8],
          conflicts: [{ id: 7, reason: "Assignment changed" }],
        },
      ],
    }),
  );
  const post = vi
    .spyOn(apiClient, "post")
    .mockResolvedValue(response({ moves: [], blocked: [], totals: [] }));
  render(<Rebalance refresh={vi.fn()} />);
  fireEvent.click(screen.getByText("Review scheduled moves"));
  await screen.findByText(/Assignment changed/);
  fireEvent.change(screen.getByLabelText(/New date/), { target: { value: date } });
  fireEvent.click(screen.getByText("Preview a new plan"));
  await screen.findByText("No eligible moves");
  expect(post).toHaveBeenCalledWith("/api/v1/employer/workday/rebalance", {
    excluded: [8],
    date,
    token: undefined,
  });
});
const bookmark = { id: 17, title: "Writer", note: "published", priority: "low", version: "17-1" };
function mockNotes() {
  const rows = [{ ...bookmark }];
  vi.spyOn(apiClient, "get").mockImplementation(async () => response({ items: rows }));
  return rows;
}
it("recovers a failed edit in this tab only for the original account and checks competing versions", async () => {
  const rows = mockNotes();
  vi.spyOn(apiClient, "put")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(response({ version: "17-3" }));
  openPanel(<BookmarkNotes accountId={9} />);
  fireEvent.change(await screen.findByLabelText("Writer"), { target: { value: "pending" } });
  expect(screen.getByText("Saving…")).toBeTruthy();
  window.dispatchEvent(new Event("pagehide"));
  await screen.findByText("Could not update notes");
  cleanup();
  openPanel(<BookmarkNotes accountId={10} />);
  await screen.findByDisplayValue("published");
  cleanup();
  openPanel(<BookmarkNotes accountId={9} />);
  await screen.findByDisplayValue("pending");
  cleanup();
  rows[0].version = "17-2";
  openPanel(<BookmarkNotes accountId={9} />);
  await screen.findByText("Review competing edits");
  fireEvent.change(screen.getByLabelText("Writer"), { target: { value: "updated" } });
  fireEvent.click(screen.getByText("Refresh comparison"));
  fireEvent.click(await screen.findByText("Save my version"));
  await screen.findByText("Note saved");
  expect(sessionStorage.length).toBe(0);
});
it("ignores broken session data and allows saving with storage disabled", async () => {
  mockNotes();
  sessionStorage.setItem("bookmark.pending.9.17", "{");
  openPanel(<BookmarkNotes accountId={9} />);
  const input = await screen.findByLabelText("Writer");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("unavailable");
  });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw Error("unavailable");
  });
  const put = vi.spyOn(apiClient, "put").mockResolvedValue(response({}));
  fireEvent.change(input, { target: { value: "edit" } });
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  await screen.findByText("Draft saved");
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  fireEvent.click(screen.getByText("Discard draft"));
  expect(confirm).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Discard draft"));
  await screen.findByText("Draft discarded");
  expect(put).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ mode: "discard" }));
  fireEvent.click(screen.getByText("Delete note"));
  await screen.findByText("Note saved");
  expect(put).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ note: null }));
});
it("retries calendar loading and changes month with unavailable storage", async () => {
  const items = [
    { start: "2026-12-21T12:00:00Z", title: "Screen", kind: "Interview", minutes: 30, key: "a" },
    { start: "2026-12-24", title: "Listing", kind: "Application deadline", minutes: 0, key: "b" },
  ];
  const call = vi.spyOn(apiClient, "get").mockRejectedValue(new Error());
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error();
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error();
  });
  openPanel(<CandidateCalendar accountId={2} />);
  const retry = await screen.findByText("Retry");
  call.mockResolvedValue(response({ items }));
  fireEvent.click(retry);
  await screen.findByText(/Screen/);
  fireEvent.click(screen.getByText("Monthly"));
  fireEvent.change(screen.getByLabelText("Monthly"), { target: { value: "2026-12" } });
  const check = screen.getAllByRole("checkbox")[2];
  fireEvent.click(check);
  expect(screen.queryByText(/Screen/)).toBeNull();
  fireEvent.click(check);
  await screen.findByText(/Screen/);
  fireEvent.click(screen.getByText("Upcoming"));
  await screen.findByText(/Listing/);
});
it("shows pending offer and goal failures and permits retry", async () => {
  const get = vi.spyOn(apiClient, "get").mockRejectedValue(new Error());
  fireEvent.click(render(<CompareOffers />).getByText("Compare offers"));
  await screen.findByText("Retry");
  get.mockResolvedValue(response({ items: [] }));
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByText("No pending offers");
  cleanup();
  get.mockRejectedValue(new Error());
  openPanel(<WeeklyGoals />);
  await screen.findByText(/Could not update goals/);
  cleanup();
  openPanel(<ExtensionRequest offer="key" employer refresh={vi.fn()} />);
  await screen.findByRole("alert");
  cleanup();
  get.mockResolvedValue(response({ status: null }));
  openPanel(<ExtensionRequest offer="key" employer refresh={vi.fn()} />);
  expect(await screen.findByText("No request yet")).toBeTruthy();
});
it("declines an extension and exposes the outcome", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue(response({ status: "requested", until: null }));
  const post = vi.spyOn(apiClient, "post").mockResolvedValue(response({ status: "rejected", until: null }));
  openPanel(<ExtensionRequest offer="key" employer refresh={vi.fn()} />);
  fireEvent.click(await screen.findByText("Decline extension"));
  await screen.findByText(/rejected/);
  expect(post).toHaveBeenCalledWith("/api/v1/offers/key/extension", { decision: "rejected" });
});
it("handles pool pagination, expiry and failed lookups", async () => {
  const get = vi.spyOn(apiClient, "get").mockResolvedValue(response({ items: [], lastPage: 2 }));
  openPanel(<TalentPool />);
  fireEvent.click(await screen.findByText("Next members"));
  const back = await screen.findByText("Previous members");
  expect(get).toHaveBeenCalledWith("/api/v1/employer/talent", { params: { page: 2 } });
  get.mockRejectedValue(new Error());
  fireEvent.click(back);
  await screen.findByText("Unable to load the talent pool.");
  cleanup();
  openPanel(<PoolConsent id={2} />);
  await screen.findByRole("alert");
});
it("keeps blocked moves visible, rechecks exclusions and never applies a cancelled preview", async () => {
  const move = { id: 1, from: "A", to: "B", title: "Manager", reason: "Over capacity" };
  const plan = {
    moves: [move],
    totals: [{ id: 2, name: "B", before: 1, after: 2 }],
    blocked: [{ id: 3, title: "Designer", reason: "No remaining capacity" }],
    token: "fresh",
  };
  const post = vi.spyOn(apiClient, "post").mockResolvedValue(response(plan));
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const refresh = vi.fn();
  render(<Rebalance refresh={refresh} />);
  fireEvent.click(screen.getByText("Preview workload redistribution"));
  await screen.findByText(/No remaining capacity/);
  fireEvent.click(screen.getByText("Exclude and recalculate"));
  const restore = await screen.findByText(/Restore application/);
  await waitFor(() => expect(restore.closest("fieldset")?.disabled).toBe(false));
  fireEvent.click(restore);
  await waitFor(() => expect(screen.queryByText(/Restore application/)).toBeNull());
  const apply = screen.getByText("Apply moves");
  await waitFor(() => expect(apply.closest("fieldset")?.disabled).toBe(false));
  fireEvent.click(apply);
  expect(post).toHaveBeenCalledTimes(3);
  fireEvent.click(apply);
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  post.mockRejectedValue(new Error());
  fireEvent.click(screen.getByText("Preview workload redistribution"));
  await screen.findByRole("alert");
});
import {
  JobApplicationTimeline,
  eventDestination,
} from "@/features/applications/presentation/components/JobApplicationTimeline";
import { calendarFile } from "@/features/jobs/presentation/components/CandidateCalendar";
it("links extension activity to the live offer and opens exact sent and interview records", async () => {
  const get = vi
    .spyOn(apiClient, "get")
    .mockResolvedValueOnce(
      response({
        kind: "offer",
        id: 7,
        status: "pending",
        time: "2026-12-01",
        description: "Offer terms",
        minutes: null,
      }),
    )
    .mockResolvedValueOnce(
      response({
        kind: "interview",
        id: 3,
        status: "scheduled",
        time: "2026-12-01",
        description: "Join meeting",
        minutes: 30,
      }),
    );
  const dates = { occurredAt: "2026-12-01", relatedAt: "2026-12-02" };
  render(
    <JobApplicationTimeline
      candidate
      offer
      applicationId={5}
      onPage={vi.fn()}
      timeline={{
        items: [
          { key: "activity-2", type: "offer_extension_approved", ...dates },
          { key: "sent-7", type: "offer_sent", ...dates },
          { key: "activity-3", type: "interview_reschedule_requested", ...dates },
          { key: "activity-4", type: "interview_scheduled", ...dates },
        ],
        pagination: { currentPage: 1, lastPage: 1, perPage: 10, total: 4 },
      }}
    />,
  );
  expect(screen.getByText("Response deadline extended").getAttribute("href")).toBe("#candidate-offer");
  fireEvent.click(screen.getByText("Job offer sent"));
  await screen.findByText("Offer terms");
  fireEvent.click(screen.getByText("Job offer sent"));
  expect(screen.queryByText("Offer terms")).toBeNull();
  fireEvent.click(screen.getByText("Interview reschedule requested"));
  await screen.findByText("Join meeting");
  expect(get).toHaveBeenCalledTimes(2);
  expect(eventDestination("onboarding_completed", false, true)).toBe("#candidate-onboarding");
  expect(eventDestination("application_submitted", false, false)).toBe("#application-next-step");
});
it("folds long multilingual calendar summaries and escapes punctuation", () => {
  const text = calendarFile([
    {
      key: "7",
      kind: "Interview",
      title: "ไทย".repeat(22) + ",a;b",
      start: "2027-01-01T10:00:00Z",
      minutes: 45,
    },
  ]);
  expect(text).toContain("DTEND:20270101T104500Z");
  expect(text).toContain("\r\n ");
  expect(text.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
});
it("revalidates a conflict before restoring a competing server draft", async () => {
  let rows: object[] = [bookmark];
  vi.spyOn(apiClient, "get").mockImplementation(async () => response({ items: rows }));
  vi.spyOn(apiClient, "put").mockRejectedValue({ response: { status: 409 } });
  openPanel(<BookmarkNotes accountId={31} />);
  fireEvent.change(await screen.findByLabelText("Writer"), { target: { value: "mine" } });
  rows = [];
  fireEvent.click(screen.getByText("Save note"));
  await screen.findByText("Could not update notes");
  rows = [{ ...bookmark, note: null, version: "17-2", draft: { note: "theirs", priority: "high" } }];
  fireEvent.click(screen.getByText("Refresh comparison"));
  await screen.findByText("theirs");
  rows = [{ ...bookmark, version: "17-3", draft: { note: "updated", priority: "low" } }];
  fireEvent.click(screen.getByText("Keep server version"));
  await screen.findByText("updated");
  fireEvent.click(screen.getByText("Keep server version"));
  await screen.findByDisplayValue("updated");
  expect(sessionStorage.length).toBe(0);
});
it("ignores invalid saved drafts and deletes a draft only with confirmation", async () => {
  mockNotes();
  const put = vi.spyOn(apiClient, "put").mockResolvedValue(response({ version: "17-2" }));
  sessionStorage.setItem(
    "bookmark.pending.9.17",
    JSON.stringify({ version: "17-1", priority: "low", note: 12 }),
  );
  openPanel(<BookmarkNotes accountId={9} />);
  fireEvent.change(await screen.findByDisplayValue("published"), { target: { value: "mine" } });
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  fireEvent.click(screen.getByText("Delete note"));
  expect(put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete note"));
  await screen.findByText("Note saved");
  expect(put).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ note: null }));
});
it("surfaces stale invitation errors for an expired membership", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue(
    response({
      items: [{ id: 9, name: "Former", skills: [], expires: "2026-12-01" }],
      jobs: [],
      lastPage: 1,
    }),
  );
  vi.spyOn(apiClient, "put").mockRejectedValue(new Error());
  openPanel(<TalentPool />);
  fireEvent.click(await screen.findByText("Save notes"));
  expect(await screen.findByText(/Unable to save/)).toBeTruthy();
});
it("handles missing offer fields and a rejected request without changing the page", async () => {
  const get = vi
    .spyOn(apiClient, "get")
    .mockResolvedValue(
      response({
        items: [
          { id: 1, title: "Role", company: "Example", terms: "Details", minimum: null, maximum: 50000 },
        ],
      }),
    );
  openPanel(<CompareOffers />);
  fireEvent.click(await screen.findByRole("checkbox"));
  expect(screen.getAllByText("Not specified")).toHaveLength(2);
  cleanup();
  get.mockResolvedValue(response({ status: null }));
  vi.spyOn(apiClient, "post").mockRejectedValue(new Error());
  const refresh = vi.fn();
  openPanel(<ExtensionRequest employer={false} offer="x" refresh={refresh} />);
  fireEvent.click(await screen.findByText("Request extension"));
  await screen.findByRole("alert");
  expect(refresh).not.toHaveBeenCalled();
});
