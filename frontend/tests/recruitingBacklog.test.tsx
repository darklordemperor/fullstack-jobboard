// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ResumeRetentionPage from "@/app/(dashboard)/admin/operations/resume-retention/page";
import JobListingTemplatesPage from "@/app/(dashboard)/employer/jobs/templates/page";
import RecruiterWorkdayPage from "@/app/(dashboard)/employer/workday/page";
import { RecruitingActivity } from "@/features/employer/presentation/components/RecruitingActivity";
import { RecruitingRounds } from "@/features/employer/presentation/components/RecruitingRounds";
import { RecruitingMessageTemplates } from "@/features/applications/presentation/components/RecruitingMessageTemplates";
import { BulkRecruiterAssignment } from "@/features/applications/presentation/components/BulkRecruiterAssignment";
import { BulkApplicantStage } from "@/features/applications/presentation/components/BulkApplicantStage";
import { ApplicationMessages } from "@/features/applications/presentation/components/ApplicationMessages";
import { CandidateActions } from "@/features/applications/presentation/components/CandidateActions";
import { OnboardingChecklist } from "@/features/applications/presentation/components/OnboardingChecklist";
import { AccountClosure } from "@/features/auth/presentation/components/AccountClosure";
import { applicationAssignments, listJobseekerApplications, updateJobApplicationStatus } from "@/features/applications/composition/applicationDependencies";
import type { JobApplication } from "@/features/applications/domain/entities/JobApplication";
import { listCandidateInterviews } from "@/features/interviews/composition/interviewDependencies";
import type { Interview } from "@/features/interviews/domain/entities/Interview";
import { InterviewAvailabilityMessage } from "@/features/interviews/presentation/components/InterviewAvailabilityMessage";
import { RecruiterAvailabilityEditor } from "@/features/interviews/presentation/components/RecruiterAvailabilityEditor";
import { SavedJobsComparison } from "@/features/jobs/presentation/components/SavedJobsComparison";
import { getJobListing } from "@/features/jobs/composition/jobDependencies";
import type { JobListingDetails } from "@/features/jobs/domain/entities/JobListing";
import ModerationTriagePage from "@/app/(dashboard)/admin/moderation-triage/page";
import { ModerationTriageHistory } from "@/features/admin/presentation/components/ModerationTriageHistory";
import OperationsPage from "@/app/(dashboard)/admin/operations/page";
import SavedSearchesPage from "@/app/(dashboard)/jobseeker/saved-searches/page";
import { savedJobSearches, type SavedJobSearch } from "@/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository";
import { CampaignEvent } from "@/features/jobs/presentation/components/CampaignEvent";
import { applicationMessages } from "@/features/applications/infrastructure/http/LaravelApplicationMessageRepository";
import { jobListingTemplates } from "@/features/employer/infrastructure/http/LaravelJobListingTemplates";
import { apiClient } from "@/infrastructure/http/apiClient";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); router.push.mockClear(); sessionStorage.clear(); });

const templates = [{ id: 7, name: "Original" }, { id: 8, name: "Another" }];
const draft = { title: "Engineer", location: "Bangkok", category: "IT", employmentType: "remote" as const, description: "Build hiring tools.", salaryMinimum: 0, salaryMaximum: 0 };

it("shows saved job differences and handles a listing withdrawn after it was selected", async () => {
  const job = { id: 6, title: "Research Engineer", location: "Bangkok", employmentType: "remote",
    salary: { minimum: 40000, maximum: 60000, currency: "THB" }, applicationDeadline: "2027-02-01" } as JobListingDetails;
  vi.spyOn(getJobListing, "execute").mockImplementation(async (id) => {
    if (id === 6) return job;
    throw Object.assign(new Error("Unavailable"), { response: { status: 404 } });
  });
  const view = render(<SavedJobsComparison onRemove={vi.fn()} ids={[]} />);
  expect(screen.getByText("Select up to three saved jobs to compare.")).toBeTruthy();
  view.rerender(<SavedJobsComparison onRemove={vi.fn()} ids={[6, 7]} />);
  const table = await screen.findByRole("table");
  expect((await within(table).findByRole("link", { name: job.title })).getAttribute("href")).toBe("/jobseeker/browse/6");
  expect(within(table).getByText("Bangkok")).toBeTruthy();
  expect(within(table).getByText("Job listing unavailable")).toBeTruthy();
});

it("moves eligible applicants in bulk and retains rejected selections", async () => {
  const apps = [
    { id: 1, status: "submitted", applicant: { name: "First", email: "first@example.test" } },
    { id: 2, status: "hired", applicant: { name: "Second", email: "second@example.test" } },
    { id: 3, status: "submitted", applicant: { name: "Third", email: "third@example.test" } },
  ] as JobApplication[];
  const update = vi.spyOn(updateJobApplicationStatus, "execute").mockResolvedValueOnce(apps[0]).mockRejectedValueOnce(new Error("Stale"));
  const refreshed = vi.fn();
  render(<BulkApplicantStage applications={apps} onMoved={refreshed} />);
  fireEvent.click(screen.getByText("Move multiple applicants"));
  for (const item of apps) fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(item.applicant.email) }));
  fireEvent.click(screen.getByRole("button", { name: "Move selected applicants" }));
  const status = (await screen.findByRole("status")).textContent;
  expect(status).toContain("Applicants moved 1");
  expect(status).toContain("Could not move 2");
  expect(update.mock.calls).toEqual([[1, "reviewing"], [3, "reviewing"]]);
  expect(refreshed).toHaveBeenCalledOnce();
  expect((screen.getByRole("checkbox", { name: /second@example/ }) as HTMLInputElement).checked).toBe(true);
});

it("submits local working hours and displays saves and failures", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: null } });
  const save = vi.spyOn(apiClient, "put").mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("Invalid hours"));
  render(<RecruiterAvailabilityEditor />);
  fireEvent.click(screen.getByText("Interview working hours"));
  fireEvent.change(await screen.findByLabelText("Buffer (minutes)"), { target: { value: "45" } });
  fireEvent.change(screen.getByLabelText(/Days off/), { target: { value: "2027-01-01, 2027-01-04" } });
  fireEvent.click(screen.getByRole("button", { name: "Save working hours" }));
  await screen.findByRole("status");
  expect(save).toHaveBeenCalledWith("/api/v1/employer/workday/availability", {
    timezone: "Asia/Bangkok", weekdays: [1, 2, 3, 4, 5], opensAt: "09:00", closesAt: "17:00",
    daysOff: ["2027-01-01", "2027-01-04"], bufferMinutes: 45,
  });
  fireEvent.click(screen.getByRole("button", { name: "Save working hours" }));
  await screen.findByRole("alert");
});

it("records a moderation assignment and sends filters to the API", async () => {
  const item = { kind: "report", id: 8, reportId: 8, title: "Job", priority: "normal", dueOn: null, reviewerId: null };
  const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: { items: [item], reviewers: [{ id: 2, name: "Reviewer" }], lastPage: 2 } } });
  const put = vi.spyOn(apiClient, "put").mockResolvedValue({});
  render(<ModerationTriagePage />);
  const card = within(await screen.findByRole("listitem"));
  fireEvent.change(card.getByLabelText("Reviewer"), { target: { value: "2" } });
  fireEvent.change(card.getByLabelText("Priority"), { target: { value: "urgent" } });
  fireEvent.change(card.getByLabelText("Due date"), { target: { value: "2027-01-04" } });
  fireEvent.click(card.getByRole("button", { name: "Save assignment" }));
  await screen.findByText("Moderation assignment saved.");
  expect(put).toHaveBeenCalledWith("/api/v1/admin/moderation-triage/report/8", { reviewerId: 2, priority: "urgent", dueOn: "2027-01-04" });
  fireEvent.change(screen.getByLabelText("Assignment"), { target: { value: "mine" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await waitFor(() => expect(get.mock.calls.some(([url]) => url.includes("assignment=mine"))).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(get.mock.calls.some(([url]) => url.includes("page=2"))).toBe(true));
});

it("sends saved search edits with the previous filters loaded and allows retry after a validation error", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: { timezone: "Asia/Bangkok" } } });
  const saved: SavedJobSearch = { id: 7, name: "Remote roles", url: "/jobseeker/browse", digestEnabled: true, filters: {
    keyword: "Engineering", location: "Bangkok", category: "Software", employmentTypes: ["remote"], salaryCap: 90000,
    salaryFloor: 60000, sort: "salary_desc", postedWithinDays: 7,
  } };
  const plain: SavedJobSearch = { ...saved, id: 8, name: "Any job", digestEnabled: false, filters: {} };
  vi.spyOn(savedJobSearches, "list").mockResolvedValue([saved, plain]);
  const edit = vi.spyOn(savedJobSearches, "replace").mockRejectedValueOnce(new Error("Please check the filters."))
    .mockResolvedValueOnce({ ...saved, name: "Updated search" })
    .mockResolvedValueOnce({ ...plain, name: "Any job updated" });
  await act(async () => render(<SavedSearchesPage />));
  const [first, second] = screen.getAllByRole("article").map((item) => within(item));
  fireEvent.click(first.getByRole("button", { name: "Edit saved search" }));
  expect((first.getByLabelText("Remote", { exact: true }) as HTMLInputElement).checked).toBe(true);
  fireEvent.change(first.getByLabelText("Search name"), { target: { value: " Updated search " } });
  fireEvent.change(first.getByLabelText("Search jobs"), { target: { value: "" } });
  fireEvent.change(first.getByLabelText("Sort by"), { target: { value: "relevance" } });
  fireEvent.click(first.getByRole("button", { name: "Save changes" }));
  await screen.findByText("Please check the filters.");
  expect(edit).toHaveBeenLastCalledWith(7, { name: "Updated search", filters: { ...saved.filters, keyword: null, sort: "relevance" } });
  fireEvent.click(first.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("heading", { name: "Updated search" });
  fireEvent.click(second.getByRole("button", { name: "Edit saved search" }));
  fireEvent.click(second.getByRole("button", { name: "Cancel" }));
  fireEvent.click(second.getByRole("button", { name: "Edit saved search" }));
  fireEvent.click(second.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("heading", { name: "Any job updated" });
  expect(edit).toHaveBeenLastCalledWith(8, { name: "Any job", filters: {
    keyword: null, location: null, category: null, sort: "newest", salaryFloor: null, salaryCap: null, employmentTypes: [], postedWithinDays: null,
  },
  });
});

it("updates the stage limits in recruiter workday and shows the overdue assignee", async () => {
  const get = vi.spyOn(apiClient, "get").mockImplementation(async (url) => ({ data: { data: url.endsWith("/workday") ? {
    date: "2026-12-10", assigned: [], waitingForReply: [], interviews: [], pendingOffers: [],
    canConfigureStageLimits: true, stageLimits: { submitted: 3, reviewing: 4, shortlisted: 7 },
    overduePagination: { total: 22, currentPage: 1, lastPage: 2 },
    overdueFilters: { listings: [{ id: 9, name: "Analyst" }], recruiters: [{ id: 1, name: "Jan" }] },
    overdue: [{ applicationId: 26, applicant: "Candidate", jobTitle: "Analyst", recruiter: "Jan", stage: "reviewing",
      enteredStageAt: "2026-12-01T07:00:00Z", dueAt: "2026-12-05T07:00:00Z", overdueDays: 5 },
      { applicationId: 27, applicant: "Second", jobTitle: "Analyst", recruiter: null, stage: "submitted" }],
  } : null } }));
  const put = vi.spyOn(apiClient, "put").mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({});
  render(<RecruiterWorkdayPage />);
  expect((await screen.findByRole("link", { name: "Candidate · Analyst" })).getAttribute("href")).toBe("/employer/applications/26");
  expect(screen.getByText(/· Jan/)).toBeTruthy();
  expect(screen.getByText(/· Unassigned/)).toBeTruthy();
  expect(screen.getByText(/Days overdue 5/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Job listing"), { target: { value: "9" } });
  fireEvent.change(screen.getByLabelText("Application stage"), { target: { value: "reviewing" } });
  fireEvent.change(screen.getByLabelText("Recruiter"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await waitFor(() => expect(get).toHaveBeenCalledWith("/api/v1/employer/workday", expect.objectContaining({
    params: { listing: "9", stage: "reviewing", recruiter: "0", overduePage: 1 },
  })));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(get).toHaveBeenCalledWith("/api/v1/employer/workday", expect.objectContaining({
    params: { listing: "9", stage: "reviewing", recruiter: "0", overduePage: 2 },
  })));
  expect(screen.getByText(/Total overdue applications 22/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Reviewing (Days)"), { target: { value: "6" } });
  fireEvent.click(screen.getByRole("button", { name: "Save stage limits" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Save stage limits" }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put).toHaveBeenLastCalledWith("/api/v1/employer/workday/stage-limits", { submitted: 3, reviewing: 6, shortlisted: 7 });
});

it("loads moderation history only when opened and paginates recorded changes", async () => {
  const prior = { reviewer_id: null, reviewer_name: null, priority: "normal", due_on: null };
  const next = { reviewer_id: 2, reviewer_name: "Reviewer", priority: "urgent", due_on: "2026-12-14" };
  const get = vi.spyOn(apiClient, "get").mockResolvedValueOnce({ data: { data: {
    items: [{ id: 1, actorName: "Admin actor", changedAt: "2026-12-11T08:00:00Z", previous: prior, next }],
    lastPage: 2,
  } } }).mockResolvedValueOnce({ data: { data: { items: [], lastPage: 2 } } }).mockRejectedValueOnce(new Error("Offline"));
  const { container } = render(<ModerationTriageHistory endpoint="/history" revision={0} />);
  expect(get).not.toHaveBeenCalled();
  const details = container.querySelector("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  expect(await screen.findByText("Admin actor")).toBeTruthy();
  expect(screen.getByText("Unassigned → Reviewer")).toBeTruthy();
  expect(screen.getByText("normal → urgent")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("No assignment changes yet.");
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await screen.findByRole("alert");
});

it.each([true, false])("shows scanner health and retries a single scan (error=%s)", async (error) => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: {
    tasks: [], failedQueue: null,
    fileScans: { waiting: 1, oldestWaitingMinutes: error ? null : 16,
      lastSuccessfulScanAt: error ? null : "2026-12-11T00:00:00Z", retryable: ["scan-id"] },
  } } });
  const post = vi.spyOn(apiClient, "post");
  if (error) post.mockRejectedValue(new Error("Offline"));
  else post.mockResolvedValue({});
  render(<OperationsPage />);
  const metrics = await screen.findByRole("region", { name: "Private file scanning" });
  fireEvent.click(within(metrics).getByRole("button", { name: "Retry file scan" }));
  await screen.findByText(error ? "The file scan could not be queued." : "File scan queued.");
  expect(post).toHaveBeenCalledWith("/api/v1/admin/operations/file-scans/scan-id/retry");
});

it("automatically refreshes waiting attachments and stops after the final scan result", async () => {
  const item = { id: 1, authorName: "Candidate", authorRole: "jobseeker" as const, body: "PDF", createdAt: "2026-12-11T00:00:00Z" };
  const history = { unreadCount: 0, pagination: { currentPage: 1, perPage: 20, lastPage: 1, total: 1 } };
  vi.useFakeTimers();
  try {
    const list = vi.spyOn(applicationMessages, "list").mockResolvedValueOnce({
      ...history, items: [{ ...item, attachment: { originalName: "file.pdf", size: 10, scanStatus: "pending" } }],
    }).mockResolvedValueOnce({
      ...history, items: [{ ...item, attachment: { originalName: "file.pdf", size: 10, scanStatus: "clean" } }],
    });
    await act(async () => render(<ApplicationMessages applicationId={51} />));
    expect(screen.getByText("Waiting for file scan")).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole("button", { name: "Download attachment" })).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(20_000));
    expect(list).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it("retries only the selected failed maintenance record and reports success or failure", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: {
    tasks: [{ command: "onboarding:send-reminders", runs: [] }, { command: "accounts:purge-resumes", runs: [] }],
    failedQueue: null,
    maintenance: { pendingReminders: 2, pendingPurges: 1, failures: [
      { id: 10, command: "accounts:purge-resumes", itemId: 99, failedAt: "2026-12-11T05:00:00Z" },
      { id: 11, command: "onboarding:send-reminders", itemId: 100, failedAt: "2026-12-11T05:00:00Z" },
    ] },
  } } });
  const post = vi.spyOn(apiClient, "post").mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce({});
  render(<OperationsPage />);
  const [first, second] = await screen.findAllByRole("button", { name: "Retry this item" });
  fireEvent.click(first);
  await screen.findByRole("alert");
  await waitFor(() => expect((second as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(second);
  await screen.findByText("Maintenance retry finished.");
  expect(post.mock.calls).toEqual([
    ["/api/v1/admin/operations/maintenance/10/retry"], ["/api/v1/admin/operations/maintenance/11/retry"],
  ]);
});

it("sends a PDF attachment and only provides downloads for scanned messages", async () => {
  const base = { authorName: "Candidate", authorRole: "jobseeker" as const, body: "Document", createdAt: "2026-12-11T00:00:00Z" };
  const history: Awaited<ReturnType<typeof applicationMessages.list>> = {
    items: [
      { ...base, id: 4, attachment: { originalName: "pending.pdf", scanStatus: "pending", size: 100 } },
      { ...base, id: 5, attachment: { originalName: "clean.pdf", scanStatus: "clean", size: 100 } },
      { ...base, id: 6, attachment: { originalName: "rejected.pdf", scanStatus: "rejected", size: 100 } },
      { ...base, id: 7, attachment: { originalName: "retry.pdf", scanStatus: "unavailable", size: 100 } },
    ],
    unreadCount: 0, pagination: { currentPage: 1, perPage: 20, lastPage: 1, total: 4 },
  };
  vi.spyOn(applicationMessages, "list").mockResolvedValue(history);
  const send = vi.spyOn(applicationMessages, "send").mockResolvedValue(history.items[0]);
  const download = vi.spyOn(applicationMessages, "downloadAttachment").mockRejectedValue(new Error("File removed"));
  render(<ApplicationMessages applicationId={25} />);
  expect(await screen.findByText("Waiting for file scan")).toBeTruthy();
  expect(screen.getByText("File did not pass scanning")).toBeTruthy();
  expect(screen.getByText("File scanning will retry")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Download attachment" }));
  await screen.findByText("The attachment could not be downloaded.");
  expect(download).toHaveBeenCalledWith(25, 5, "clean.pdf");
  fireEvent.change(screen.getByLabelText("Write a message"), { target: { value: "See attached." } });
  fireEvent.change(screen.getByLabelText(/Attach a PDF/), { target: { files: [new File([new Uint8Array(6 * 1024 * 1024)], "large.pdf")] } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Choose a PDF no larger than 5 MB.");
  expect(send).not.toHaveBeenCalled();
  const pdf = new File(["%PDF-1.4"], "test.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText(/Attach a PDF/), { target: { files: [pdf] } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Message sent.");
  expect(send).toHaveBeenCalledWith(25, expect.objectContaining({ body: "See attached." }), pdf);
});

it("orders outstanding candidate actions across pages and removes expired and completed work", async () => {
  const application = (id: number, deadline: string | null, status: "pending" | "declined" = "pending") => ({
    id, jobListing: { title: `Job ${id}` }, offer: { expiresAt: deadline, status },
  }) as JobApplication;
  const offers = vi.spyOn(listJobseekerApplications, "execute").mockImplementation(async ({ page }) => ({
    items: page === 1 ? [application(1, null), application(2, "2025-01-01T09:00Z"), application(3, null, "declined")] : [application(4, "2099-03-02T09:00Z")],
    pagination: { currentPage: page, perPage: 50, lastPage: 2, total: 4 },
    counts: { total: 4, submitted: 0, reviewing: 0, shortlisted: 4, hired: 0, rejected: 0, withdrawn: 0 },
  }));
  const interviews = vi.spyOn(listCandidateInterviews, "execute").mockResolvedValue({
    items: [true, false].map((canCandidateRespond, index) => ({ id: 10 + index, jobListing: { title: `Interview job ${index}` }, canCandidateRespond, scheduledAt: "2099-03-01T09:00Z" }) as Interview),
    pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 2 },
    counts: { total: 2, scheduled: 2, confirmed: 0, cancelled: 0, completed: 0, declined: 0, noShow: 0 },
  });
  const view = render(<CandidateActions revision={0} />);
  expect(screen.getByRole("status").textContent).toBe("Loading pending actions…");
  await screen.findByRole("link", { name: "Respond to offer · Job 4" });
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Confirm interview · Interview job 0", "Respond to offer · Job 4", "Respond to offer · Job 1",
  ]);
  expect(offers).toHaveBeenCalledWith({ status: "shortlisted", page: 2, perPage: 50 });
  expect(screen.getByRole("link", { name: /Confirm interview/ }).getAttribute("href")).toBe("/jobseeker/interviews?status=scheduled&page=1#interview-10");
  interviews.mockRejectedValueOnce(new Error("offline"));
  view.rerender(<CandidateActions revision={1} />);
  expect((await screen.findByRole("alert")).textContent).toBe("Pending actions could not be loaded.");
});

it("keeps a candidate signed in after a rejected closure and hides confirmation for outstanding work", async () => {
  const get = vi.spyOn(apiClient, "get")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ data: { data: { openApplications: 0, incompleteOnboarding: 1, resumeCopies: 2 } } })
    .mockResolvedValueOnce({ data: { data: { openApplications: 0, incompleteOnboarding: 0, resumeCopies: 2 } } })
    .mockResolvedValueOnce({ data: null });
  const post = vi.spyOn(apiClient, "post").mockRejectedValueOnce(new Error("Incorrect password"));
  render(<AccountClosure role="jobseeker" />);
  const review = screen.getByRole("button", { name: "Review account closure" });
  fireEvent.click(review);
  await screen.findByRole("alert");
  fireEvent.click(review);
  await screen.findByText(/Incomplete onboarding tasks 1/);
  expect(screen.queryByLabelText("Password to close account")).toBeNull();
  fireEvent.click(review);
  const password = await screen.findByLabelText<HTMLInputElement>("Password to close account");
  expect(screen.queryByLabelText(/Why are you closing/)).toBeNull();
  fireEvent.change(password, { target: { value: "mistyped-password" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Close candidate account" }));
  await screen.findByText(/Account closure could not be completed/);
  expect(password.value).toBe("");
  expect(get).toHaveBeenLastCalledWith("/sanctum/csrf-cookie");
  expect(post).toHaveBeenCalledWith("/api/v1/jobseeker/account-closure", { password: "mistyped-password", confirmed: true });
});

it("tells an employer what closing the account changes before asking for a password", async () => {
  const open = { openApplications: 2, incompleteOnboarding: 0, publishedListings: 3, teamMembers: 4, assignedElsewhere: 1 };
  const get = vi.spyOn(apiClient, "get")
    .mockResolvedValueOnce({ data: { data: open } })
    .mockResolvedValueOnce({ data: { data: { ...open, openApplications: 0 } } })
    .mockResolvedValueOnce({ data: null });
  const post = vi.spyOn(apiClient, "post").mockRejectedValueOnce(new Error("Incorrect password"));
  render(<AccountClosure role="employer" />);
  const review = screen.getByRole("button", { name: "Review account closure" });
  fireEvent.click(review);
  await screen.findByText(/Published jobs to close 3 · Team members who lose access 4 · Applications to hand back to other teams 1/);
  expect(screen.queryByLabelText("Password to close account")).toBeNull();
  fireEvent.click(review);
  fireEvent.change(await screen.findByLabelText("Password to close account"), { target: { value: "mistyped-password" } });
  expect(screen.getByText(/Applicants keep their application history/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Why are you closing the account? (optional)"), { target: { value: "few_applicants" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Close employer account" }));
  await screen.findByRole("alert");
  expect(get).toHaveBeenNthCalledWith(1, "/api/v1/employer/account-closure");
  expect(post).toHaveBeenCalledWith("/api/v1/employer/account-closure", { password: "mistyped-password", confirmed: true, reason: "few_applicants" });
});

it("shows overdue and upcoming onboarding tasks while allowing only the responsible candidate to complete one", async () => {
  const tasks = [
    { id: 1, title: "Old task", responsible: "jobseeker", dueOn: "2000-01-01", completedAt: null },
    { id: 2, title: "Task due today", responsible: "employer", dueOn: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(new Date()), completedAt: null },
    { id: 3, title: "Far-future task", responsible: "jobseeker", dueOn: "2099-01-01", completedAt: null },
    { id: 4, title: "Closed task", responsible: "jobseeker", dueOn: "2000-01-01", completedAt: "2000-01-01T00:00Z" },
  ];
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: tasks } });
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { data: tasks } });
  render(<OnboardingChecklist applicationId={8} role="jobseeker" />);
  await screen.findByText("Overdue");
  expect(screen.getByText("Due soon")).toBeTruthy();
  expect(screen.getByText("Completed")).toBeTruthy();
  const buttons = screen.getAllByRole("button", { name: "Mark complete" });
  expect(buttons).toHaveLength(2);
  fireEvent.click(buttons[0]);
  await waitFor(() => expect(post).toHaveBeenCalledWith("/api/v1/job-applications/8/onboarding/1", {}));
});

it("assigns checked applicants and keeps failed applicants selected for retry", async () => {
  vi.spyOn(applicationAssignments, "list").mockResolvedValue([{ id: 14, name: "Recruiter A" }]);
  const assign = vi.spyOn(applicationAssignments, "assign").mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Applicant no longer available"));
  const onAssigned = vi.fn();
  const applications = [1, 2].map((id) => ({ id, applicant: { id, name: `Candidate ${id}`, email: `candidate${id}@example.test` } }) as JobApplication);
  render(<BulkRecruiterAssignment applications={applications} onAssigned={onAssigned} />);
  fireEvent.click(screen.getByText("Assign multiple applicants"));
  await screen.findByRole("option", { name: "Recruiter A" });
  fireEvent.change(screen.getByRole("combobox", { name: "Recruiter" }), { target: { value: "14" } });
  const first = screen.getByRole<HTMLInputElement>("checkbox", { name: /Candidate 1/ });
  const second = screen.getByRole<HTMLInputElement>("checkbox", { name: /Candidate 2/ });
  fireEvent.click(first);
  fireEvent.click(second);
  fireEvent.click(screen.getByRole("button", { name: "Assign selected applicants" }));
  expect((await screen.findByRole("status")).textContent).toBe("Assignments saved 1 · Failed assignments 1");
  expect(first.checked).toBe(false);
  expect(second.checked).toBe(true);
  expect(assign.mock.calls).toEqual([[1, 14], [2, 14]]);
  expect(onAssigned).toHaveBeenCalledOnce();
});

it("localizes the recruiter workday, activity and message-template controls when the language changes", async () => {
  vi.spyOn(apiClient, "get").mockImplementation(async (url) => ({ data: { data: url.endsWith("/workday") ? {
    date: "2026-12-10", assigned: [], waitingForReply: [], interviews: [], pendingOffers: [],
  } : url.endsWith("/activity") ? { items: [], page: 1, lastPage: 1 } : url.endsWith("/availability") ? null : [] } }));
  const components = <><RecruiterWorkdayPage /><RecruitingActivity labels={{}} /><RecruitingMessageTemplates body="" onSelect={vi.fn()} /></>;
  const view = render(<JobSearchLanguageProvider language="en">{components}</JobSearchLanguageProvider>);
  await screen.findByRole("heading", { name: "Recruiter workday" });
  view.rerender(<JobSearchLanguageProvider language="th">{components}</JobSearchLanguageProvider>);
  expect(screen.getByRole("heading", { name: "งานประจำวันของทีมสรรหา" })).toBeTruthy();
  expect(await screen.findByText("ไม่พบกิจกรรมตามตัวกรองนี้")).toBeTruthy();
  expect(screen.getByText("เทมเพลตข้อความ", { exact: true })).toBeTruthy();
});

it("previews, renames, cancels deletion, and then deletes a template", async () => {
  vi.spyOn(jobListingTemplates, "list").mockResolvedValue(templates);
  vi.spyOn(jobListingTemplates, "draft").mockResolvedValue(draft);
  const rename = vi.spyOn(jobListingTemplates, "rename").mockResolvedValue(undefined);
  const remove = vi.spyOn(jobListingTemplates, "remove").mockResolvedValue(undefined);
  render(<JobListingTemplatesPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Preview Original" }));
  const preview = within(await screen.findByRole("region", { name: "Template preview" }));
  expect(preview.getByText("Engineer")).toBeTruthy();
  fireEvent.change(preview.getByLabelText("Template name"), { target: { value: "New" } });
  fireEvent.click(preview.getByRole("button", { name: "Rename template" }));
  await screen.findByRole("button", { name: "Preview New" });
  expect(rename).toHaveBeenCalledWith(7, "New");
  fireEvent.click(preview.getByRole("button", { name: "Delete template" }));
  const dialog = await screen.findByRole<HTMLDialogElement>("dialog");
  act(() => dialog.close("cancel"));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(preview.getByRole("button", { name: "Delete template" }));
  await screen.findByRole("dialog");
  act(() => dialog.close("confirm"));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Preview New" })).toBeNull());
  expect(remove).toHaveBeenCalledWith(7);
});

it.each([true, false])("provides an empty or failed template list (failed=%s)", async (failed) => {
  const list = vi.spyOn(jobListingTemplates, "list").mockResolvedValue([]);
  if (failed) list.mockRejectedValue(new Error("offline"));
  render(<JobListingTemplatesPage />);
  await screen.findByText(failed ? "Templates could not be loaded." : "Save a template from an existing listing preview.");
});

it.each([true, false])("starts a new round or shows a recoverable error (failed=%s)", async (failed) => {
  vi.spyOn(apiClient, "get").mockImplementation(async (path) => ({ data: path.includes("rounds") ? { data: { items: [
    { id: 9, status: "closed", applications: 3, deadline: "2026-01-01" },
  ] } } : {} }));
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { data: { id: 10 } } });
  if (failed) post.mockRejectedValue(new Error("offline"));
  render(<RecruitingRounds id={9} canStart />);
  expect((await screen.findByRole("link", { name: "Applicants for round 1" })).getAttribute("href")).toBe("/employer/jobs/9/applicants");
  fireEvent.change(screen.getByLabelText("New round application deadline"), { target: { value: "2026-12-31" } });
  fireEvent.click(screen.getByRole("button", { name: "Create next round draft" }));
  if (failed) await screen.findByRole("alert");
  else await waitFor(() => expect(router.push).toHaveBeenCalledWith("/employer/jobs/10/edit"));
  expect(post).toHaveBeenCalledWith("/api/v1/employer/job-listings/9/rounds", { applicationDeadline: "2026-12-31" });
});

it("shows an error when recruiting rounds cannot be loaded", async () => {
  vi.spyOn(apiClient, "get").mockRejectedValue(new Error("offline"));
  render(<RecruitingRounds id={9} canStart={false} />);
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Recruiting rounds could not be loaded.");
});

it.each([true, false])("loads a saved message into the composer and saves current text (failed=%s)", async (failed) => {
  const template = { id: 1, name: "Invitation", body: "Please choose an interview time." };
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: [template] } });
  const put = vi.spyOn(apiClient, "put").mockResolvedValue({ data: { data: template } });
  if (failed) put.mockRejectedValue(new Error("offline"));
  const choose = vi.fn();
  render(<RecruitingMessageTemplates body="Edited candidate message" onSelect={choose} />);
  fireEvent.click(screen.getByText("Message templates", { exact: true }));
  await screen.findByRole("option", { name: "Invitation" });
  fireEvent.change(screen.getByLabelText("Use a template"), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("button", { name: "Replace message with template" }));
  expect(choose).toHaveBeenCalledWith(template.body);
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: template.name } });
  fireEvent.click(screen.getByRole("button", { name: "Save or replace from current message" }));
  await screen.findByRole(failed ? "alert" : "status");
  expect(put).toHaveBeenCalledWith("/api/v1/employer/message-templates", { name: template.name, body: "Edited candidate message" });
});

it.each([true, false])("validates proposed times, previews them, and sends the message (failed=%s)", async (failed) => {
  const send = vi.spyOn(applicationMessages, "send").mockImplementation(async () => {
    if (failed) throw new Error("offline");
    return {} as Awaited<ReturnType<typeof applicationMessages.send>>;
  });
  render(<InterviewAvailabilityMessage applicationId={11} />);
  fireEvent.click(screen.getByText("I can’t attend any offered time", { exact: true }));
  const first = screen.getByLabelText("First available time");
  fireEvent.change(first, { target: { value: "2020-01-01T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Review proposed times" }));
  await screen.findByText("Choose at least one future time.");
  fireEvent.change(first, { target: { value: "2099-01-01T10:00" } });
  fireEvent.change(screen.getByLabelText("Second available time (optional)"), { target: { value: "2099-01-02T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Review proposed times" }));
  fireEvent.click(await screen.findByRole("button", { name: "Send to recruiting team" }));
  await screen.findByRole(failed ? "alert" : "status");
  expect(send).toHaveBeenCalledWith(11, expect.objectContaining({ body: expect.stringContaining("2099-01-02") }));
});

it.each([true, false])("loads recruiter action links or reports an error (failed=%s)", async (failed) => {
  const get = vi.spyOn(apiClient, "get").mockImplementation(async url => url.endsWith("/availability") ? { data: { data: null } } : ({ data: { data: {
    date: "2026-12-10", assigned: [], waitingForReply: [{ applicationId: 8, applicant: "Jan", jobTitle: "Engineer" }], interviews: [], pendingOffers: [],
  } } }));
  if (failed) get.mockRejectedValue(new Error("offline"));
  render(<RecruiterWorkdayPage />);
  if (failed) await screen.findByRole("alert");
  else expect((await screen.findByRole("link", { name: "Jan · Engineer" })).getAttribute("href")).toBe("/employer/applications/8#application-messages");
});

it("sends activity filters and supports pagination", async () => {
  const get = vi.spyOn(apiClient, "get").mockImplementation(async (_, config) => {
    const page = (config?.params as { page?: number } | undefined)?.page ?? 1;
    return { data: { data: {
      items: [{ id: 3, actorName: "Jan", action: "listings.publish", subjectId: page > 1 ? null : 42, createdAt: "2026-12-10T01:00:00Z" }],
      page, lastPage: 2,
    } } };
  });
  render(<RecruitingActivity labels={{ "listings.publish": "Published a listing" }} />);
  await screen.findByText(/Published a listing/);
  fireEvent.change(screen.getByLabelText("Activity type"), { target: { value: "listings" } });
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-10" } });
  fireEvent.click(screen.getByRole("button", { name: "Filter activity" }));
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
  await waitFor(() => expect(get).toHaveBeenLastCalledWith("/api/v1/employer/team/activity", expect.objectContaining({ params: { from: "2026-12-01", to: "2026-12-10", type: "listings", page: 2 } })));
});

it("returns an empty activity state and a failed request message", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValueOnce({ data: { data: { items: [], page: 1, lastPage: 1 } } })
    .mockRejectedValueOnce(new Error("offline"));
  render(<RecruitingActivity labels={{}} />);
  await screen.findByText("No activity recorded yet for these filters.");
  fireEvent.click(screen.getByRole("button", { name: "Filter activity" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
});

it.each([true, false])("requires confirmation and refreshes or reports a retention error (failed=%s)", async (failed) => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: { days: 90, cutoff: "2026-12-01T00:00:00Z", items: [
    { id: 7, listingId: 2, status: "hired", closedAt: "2026-10-01T00:00:00Z" },
  ], history: [{ id: 8, actorId: null, days: 90, removedAt: "2026-12-02T00:00:00Z" }] } } });
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  if (failed) post.mockRejectedValue(new Error("offline"));
  render(<ResumeRetentionPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove resume for application #7" }));
  expect(post).not.toHaveBeenCalled();
  const dialog = await screen.findByRole<HTMLDialogElement>("dialog");
  act(() => dialog.close("confirm"));
  if (failed) await screen.findByRole("alert");
  else await screen.findByText("Resume for application #7 removed.");
  expect(post).toHaveBeenCalledWith("/api/v1/admin/resume-retention/7", { confirmed: true });
});

it("reuses a campaign visit key when a user starts an application", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({});
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  const portal = render(<CampaignEvent listing={8} campaign="fair" event="opened" />);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  portal.rerender(<CampaignEvent listing={8} campaign="fair" event="started" />);
  await waitFor(() => expect(post).toHaveBeenCalledWith("/api/v1/job-listings/8/campaign-events", {
    visitKey: sessionStorage.getItem("jobboard.campaign.8.fair"), campaign: "fair", event: "started",
  }));
});

it.each(["workday", "message-templates"])("sends the selected workspace for %s", async (segment) => {
  selectRecruitingWorkspace({ ownerId: 42, ownerName: "Hiring Team", manageApplications: true, manageListings: false });
  const result = await apiClient.get(`/api/v1/employer/${segment}`, {
    adapter: async (config) => ({ config, data: { workspace: config.headers.get("X-Recruiting-Workspace") }, headers: {}, status: 200, statusText: "OK" }),
  });
  expect(result.data).toEqual({ workspace: "42" });
});
