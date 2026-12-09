// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ListingReportPagination } from "@/features/admin/presentation/components/ListingReportPagination";
import { CareerProfileDetails } from "@/features/applications/presentation/components/CareerProfileDetails";
import { CareerProfileSelection } from "@/features/applications/presentation/components/CareerProfileSelection";
import { emptyCareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import { InterviewScheduleChange } from "@/features/interviews/presentation/components/InterviewScheduleChange";
import type { Interview } from "@/features/interviews/domain/entities/Interview";
import { JobListingCard } from "@/features/jobs/presentation/components/JobListingCard";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";
import type { JobListing } from "@/features/jobs/domain/entities/JobListing";

afterEach(cleanup);

it("hides single-page controls and returns to the last available page after results shrink", () => {
  const onPage = vi.fn();
  const view = render(<ListingReportPagination page={1} lastPage={1} onPage={onPage} />);
  expect(screen.queryByRole("navigation")).toBeNull();
  view.rerender(<ListingReportPagination page={5} lastPage={2} onPage={onPage} />);
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(onPage).toHaveBeenCalledWith(2);
});

it("shares only the selected career fields and previews the selected skills", () => {
  const profile = { skills: ["SQL"], experience: "Three years", portfolioUrl: null };
  const change = vi.fn();
  render(<CareerProfileSelection profile={profile} selected={emptyCareerProfile} onChange={change} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Share skills" }));
  const selected = { ...emptyCareerProfile, skills: ["SQL"] };
  expect(change).toHaveBeenCalledWith(selected);
  render(<CareerProfileDetails profile={selected} />);
  expect(screen.getByText("SQL")).toBeTruthy();
  expect(screen.queryByText("Three years")).toBeNull();
});

it("shows cancellation time after an interview is cancelled", () => {
  const time = "2026-11-05T03:00:00Z";
  const interview: Interview = {
    id: 2, jobApplicationId: 4, jobListing: { id: 6, title: "Engineer" },
    employer: { id: 1, name: "Example" }, candidate: { id: 3, name: "Candidate", email: "candidate@example.test" },
    scheduledAt: time, endsAt: "2026-11-05T04:00:00Z", durationMinutes: 60, timezone: "Asia/Bangkok",
    location: "Office", notes: null, status: "scheduled", confirmedAt: null, cancelledAt: null,
    completedAt: null, declinedAt: null, noShowAt: null, canCandidateRespond: true,
    canRecordOutcome: false, rescheduleProposal: null, createdAt: time, updatedAt: time,
  };
  const view = render(<InterviewScheduleChange interview={interview} />);
  expect(screen.queryByRole("region")).toBeNull();
  view.rerender(<InterviewScheduleChange interview={{ ...interview, status: "cancelled" }} />);
  expect(screen.getByText("Cancelled time")).toBeTruthy();
  expect(screen.getByRole("region").querySelector("time")?.dateTime).toBe(time);
});

it("links a job card to its details and exposes the screening question before applying", () => {
  const job: JobListing = {
    id: 9, title: "Engineer", employerName: "Example", location: "Bangkok", category: "Technology",
    employmentType: "full_time", salary: { minimum: 30000, maximum: 50000, currency: "THB" },
    publishedAt: "2026-11-01T00:00:00Z",
  };
  render(<JobListingCard job={job} href="/jobs/9" />);
  expect(screen.getByRole("link", { name: "View role" }).getAttribute("href")).toBe("/jobs/9");
  const details = { ...job, description: "Develop applications", screeningQuestions: [{ prompt: "Available from?", required: true }] };
  render(<JobListingDetailsPanel jobListing={details}>Apply now</JobListingDetailsPanel>);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Engineer");
  expect(screen.getByText(/Available from\?/)).toBeTruthy();
  expect(screen.getByText("Apply now")).toBeTruthy();
});
