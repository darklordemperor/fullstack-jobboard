// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";
import JobseekerApplicationsPage from "@/app/(dashboard)/jobseeker/applications/page";
import { listJobseekerApplications } from "@/features/applications/composition/applicationDependencies";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/features/applications/presentation/components/CandidateActions", () => ({
  CandidateActions: () => null,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

it("retries a failed application search with the current filters and shows the empty result", async () => {
  window.history.replaceState(null, "", "/jobseeker/applications?status=reviewing");
  const list = vi.spyOn(listJobseekerApplications, "execute")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({
      items: [],
      pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 0 },
      counts: { total: 0, submitted: 0, reviewing: 0, shortlisted: 0, rejected: 0, hired: 0, withdrawn: 0 },
    });
  render(<JobseekerApplicationsPage />);
  expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "No applications found" });
  expect(screen.getByRole("link", { name: "Browse roles" }).getAttribute("href")).toBe("/jobseeker/browse");
  expect(list).toHaveBeenCalledTimes(2);
  expect(list).toHaveBeenLastCalledWith({ status: "reviewing", search: undefined, page: 1, perPage: 10 });
});

it("translates application totals and status options in Thai", async () => {
  vi.spyOn(listJobseekerApplications, "execute").mockResolvedValue({
    items: [],
    pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 0 },
    counts: { total: 0, submitted: 0, reviewing: 0, shortlisted: 0, rejected: 0, hired: 0, withdrawn: 0 },
  });
  render(<JobSearchLanguageProvider language="th"><JobseekerApplicationsPage /></JobSearchLanguageProvider>);
  await screen.findByRole("heading", { level: 2 });
  expect(screen.getByRole("option", { name: "กำลังพิจารณา" })).toBeTruthy();
  expect(screen.getByText("ทั้งหมด")).toBeTruthy();
  expect(screen.queryByText("Submitted")).toBeNull();
});
