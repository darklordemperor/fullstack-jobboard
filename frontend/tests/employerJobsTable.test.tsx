// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EmployerJobsTable } from "@/features/employer/presentation/components/EmployerJobsTable";
import type { EmployerJobListingSummary } from "@/features/employer/domain/entities/EmployerJobListing";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const job: EmployerJobListingSummary = {
  id: 4, title: "Night porter", location: "Bangkok", employmentType: "full_time", category: "Hospitality",
  salary: { minimum: 20000, maximum: 25000, currency: "THB" }, status: "published", applicationsCount: 0, shortlistedCount: 0,
  hiringTarget: null, hiredCount: 0, moderationHidden: false, openCheck: null, publishedAt: null, updatedAt: "2026-12-26T00:00:00Z",
};
function show(changes: Partial<EmployerJobListingSummary>, canManageListings = true, language: "en" | "th" = "en") {
  const onKeepOpen = vi.fn();
  render(<JobSearchLanguageProvider language={language}>
    <EmployerJobsTable jobs={[{ ...job, ...changes }]} canManageListings={canManageListings} canManageApplications requiresEmailVerification={false}
      actionJobId={null} onPublish={vi.fn()} onKeepOpen={onKeepOpen} onClose={vi.fn()} />
  </JobSearchLanguageProvider>);
  return onKeepOpen;
}
afterEach(cleanup);

it("asks whether an old job is still open and offers the three answers", () => {
  const onKeepOpen = show({ openCheck: "waiting" });
  expect(screen.getByText("Still accepting applications?")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Set closing date" }).getAttribute("href")).toBe("/employer/jobs/4/edit");
  expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Keep open 30 days" }));
  expect(onKeepOpen).toHaveBeenCalledWith(4);
});

it("labels a job nobody answered for, in Thai too", () => {
  show({ openCheck: "unanswered" }, true, "th");
  expect(screen.getByText("อาจไม่อัปเดต")).toBeTruthy();
  expect(screen.getByRole("button", { name: "เปิดต่ออีก 30 วัน" })).toBeTruthy();
});

it("shows no question for other jobs and no button to people who cannot change jobs", () => {
  show({});
  expect(screen.queryByText("Still accepting applications?")).toBeNull();
  cleanup();
  show({ openCheck: "waiting" }, false);
  expect(screen.queryByRole("button", { name: "Keep open 30 days" })).toBeNull();
});
