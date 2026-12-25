// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { activityColumns, exportActivity, type ActivityReport } from "@/features/admin/presentation/activityReport";
import { AdminAccountActivity } from "@/features/admin/presentation/components/AdminAccountActivity";
import { AdminActivity } from "@/features/admin/presentation/components/AdminActivity";
import { ActivitySummary } from "@/features/applications/presentation/components/ActivitySummary";
import { JobViews } from "@/features/employer/presentation/components/JobViews";
import { GuestJobView } from "@/features/jobs/presentation/components/GuestJobView";
import { apiClient } from "@/infrastructure/http/apiClient";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

beforeEach(() => sessionStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const jobseeker = { signUps: 1, active: 4, jobViews: 10, savedJobs: 2, applications: 3 };
const employer = { signUps: 0, active: 2, publishedJobs: 5, firstReplies: 1, interviews: 1, offers: 1, hires: 1 };
function report(length: number, countedSince: string | null = "2026-01-01"): ActivityReport {
  const days = Array.from({ length }, (_, index) => ({ day: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10), jobseeker, employer }));
  const totals = { jobseeker: { ...jobseeker, applications: 3 * length }, employer };
  return { from: days[0].day, to: days[length - 1].day, countedSince, totals, previous: { jobseeker: { ...jobseeker, active: null, jobViews: null }, employer }, days };
}
const answer = (data: unknown) => ({ data: { data } });

it("adds up long periods per week but averages accounts that are active on many days", () => {
  expect(activityColumns(report(92), "jobseeker", "applications")).toHaveLength(92);
  const weekly = activityColumns(report(100), "jobseeker", "applications");
  expect(weekly).toHaveLength(15);
  expect(weekly[0]).toEqual({ from: "2026-01-01", to: "2026-01-07", value: 21 });
  expect(weekly[14].value).toBe(6);
  expect(activityColumns(report(100), "jobseeker", "active")[14].value).toBe(4);
});

it("exports one row per day with every number of both roles", () => {
  const rows = exportActivity(report(2)).split("\r\n");
  expect(rows).toHaveLength(3);
  expect(rows[0]).toContain('"Jobseekers: Job views"');
  expect(rows[1]).toBe('"2026-01-01","1","4","10","2","3","0","2","5","1","1","1","1"');
});

it("shows totals next to the previous period, switches the chart and checks the dates", async () => {
  const get = vi.spyOn(apiClient, "get").mockResolvedValue(answer(report(3)));
  render(<AdminActivity />);
  const jobseekers = within(await screen.findByRole("region", { name: "Jobseekers" }));
  expect(jobseekers.getByRole("button", { name: /^Job views/ }).textContent).toContain("Previous period · –");
  const views = jobseekers.getByRole("button", { name: /^Job views/ });
  fireEvent.click(views);
  expect(views.getAttribute("aria-pressed")).toBe("true");
  const chart = jobseekers.getByRole("img", { name: /^Jobseekers: Job views/ });
  fireEvent.pointerEnter(chart.children[1]);
  expect(chart.parentElement?.textContent).toContain("Jan 2, 2026");
  expect(jobseekers.getAllByRole("row", { hidden: true })).toHaveLength(4);

  fireEvent.change(screen.getByLabelText(/From/), { target: { value: "2000-01-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply dates" }));
  expect(screen.getByRole("alert").textContent).toBe("Choose up to 366 days.");
  expect(get).toHaveBeenCalledOnce();
});

it("says so when nothing was counted or the report fails", async () => {
  const get = vi.spyOn(apiClient, "get").mockResolvedValueOnce(answer(report(1, null)));
  const { unmount } = render(<AdminActivity />);
  expect(await screen.findByText(/Nothing has been counted yet/)).toBeTruthy();
  unmount();
  get.mockRejectedValueOnce(new Error("Offline"));
  render(<AdminActivity />);
  expect((await screen.findByRole("alert")).textContent).toBe("Could not load analytics");
});

it("shows an admin only the numbers of one account and says it is audited", async () => {
  vi.spyOn(apiClient, "get")
    .mockResolvedValueOnce(answer({ id: 7, name: "Mali", role: "jobseeker", lastActiveOn: null, jobs: null, applications: 4 }))
    .mockResolvedValueOnce(answer({ id: 8, name: "Acme", role: "employer", lastActiveOn: "2026-12-26", jobs: 3, applications: 9 }));
  const { container, unmount } = render(<AdminAccountActivity userId={7} name="Mali" onClose={() => {}} />);
  await screen.findByText("Not recorded");
  expect([...container.querySelectorAll("dt")].map((term) => term.textContent)).toEqual(["Last active", "Applications sent"]);
  expect(screen.getByText(/written to the audit log/)).toBeTruthy();
  unmount();
  render(<AdminAccountActivity userId={8} name="Acme" onClose={() => {}} />);
  expect(await screen.findByText("Dec 26, 2026")).toBeTruthy();
  expect(screen.getByText("Jobs created").nextSibling?.textContent).toBe("3");
});

it("lists views per job and pages through them", async () => {
  const data = { from: "2026-12-01", to: "2026-12-26", countedSince: "2026-12-26", views: 1200, applications: 30, rate: 2.5, page: 1, lastPage: 2,
    items: [{ id: 1, title: "Nurse", views: 1200, applications: 30, rate: 2.5 }, { id: 2, title: "Cook", views: 0, applications: 1, rate: null }] };
  const get = vi.spyOn(apiClient, "get").mockResolvedValue(answer(data));
  render(<JobViews from="2026-12-01" to="2026-12-26" />);
  expect((await screen.findByRole("row", { name: /Nurse/ })).textContent).toBe("Nurse1,200302.5%");
  expect(screen.getByRole("row", { name: /Cook/ }).textContent).toBe("Cook01–");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(get.mock.lastCall?.[1]?.params).toMatchObject({ page: 2 }));
});

it("shows a jobseeker what became of their applications and retries", async () => {
  const get = vi.spyOn(apiClient, "get").mockRejectedValueOnce(new Error("Offline")).mockImplementation(async (_url, options) =>
    answer({ days: (options?.params as { days: number }).days, savedJobs: 2, applications: 4, replied: 1, daysToReply: 1.5, interviews: 1, offers: 0, hires: 0 }));
  render(<ActivitySummary />);
  fireEvent.click(screen.getByText("My activity"));
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByText("1 (25%)")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Period"), { target: { value: "365" } });
  await waitFor(() => expect(get.mock.lastCall?.[1]?.params).toEqual({ days: 365 }));
  expect(await screen.findByText("1.5")).toBeTruthy();
});

it("counts a public job once a day in one tab and ignores failures", async () => {
  const post = vi.spyOn(apiClient, "post").mockRejectedValue(new Error("Offline"));
  render(<GuestJobView listing={5} />).unmount();
  await waitFor(() => expect(post).toHaveBeenCalledWith("/api/v1/job-listings/5/views"));
  render(<GuestJobView listing={5} />);
  await Promise.resolve();
  expect(post).toHaveBeenCalledOnce();
});

it("shows every statistic in Thai", async () => {
  vi.spyOn(apiClient, "get").mockImplementation(async (url) => answer(url.includes("summary")
    ? { days: 90, savedJobs: 2, applications: 4, replied: 1, daysToReply: null, interviews: 1, offers: 0, hires: 0 }
    : url.includes("users") ? { id: 8, name: "๘", role: "employer", lastActiveOn: "2026-12-26", jobs: 3, applications: 9 }
      : url.includes("views") ? { views: 1, applications: 1, rate: 100, page: 1, lastPage: 1, countedSince: "2026-12-26", items: [{ id: 1, title: "๑", views: 1, applications: 1, rate: 100 }] }
        : report(100)));
  render(<JobSearchLanguageProvider language="th"><AdminActivity /><AdminAccountActivity userId={8} name="๘" onClose={() => {}} /><JobViews from="a" to="b" /><ActivitySummary /></JobSearchLanguageProvider>);
  fireEvent.click(screen.getByText("กิจกรรมของฉัน"));
  await screen.findByText("1 (25%)");
  await screen.findByRole("region", { name: "ผู้สมัครงาน" });
  expect(document.body.textContent?.replaceAll("CSV", "")).not.toMatch(/[A-Za-z]/);
});
