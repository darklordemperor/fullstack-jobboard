// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resolvePostAuthRedirect } from "@/features/auth/domain/navigation/roleNavigation";
import type { JobListing } from "@/features/jobs/domain/entities/JobListing";
import { followedCompanies } from "@/features/jobs/infrastructure/http/LaravelFollowedCompanies";
import { FollowCompanyButton } from "@/features/jobs/presentation/components/FollowCompanyButton";
import { FollowedCompanies } from "@/features/jobs/presentation/components/FollowedCompanies";
import { SimilarJobs } from "@/features/jobs/presentation/components/SimilarJobs";
import { apiClient } from "@/infrastructure/http/apiClient";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const company = { id: 7, name: "Siam Foods" };
const answer = (...companies: { id: number; name: string }[]) => ({ data: { data: { companies } } });
function refusal(status: number) {
  const error = new AxiosError("Refused");
  error.response = { status, statusText: "", data: {}, headers: {}, config: { headers: new AxiosHeaders() } };
  return error;
}
beforeEach(() => { document.cookie = "XSRF-TOKEN=token"; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); document.cookie = "XSRF-TOKEN=; max-age=0"; });

it("follows and unfollows from the company page", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue(answer());
  const put = vi.spyOn(apiClient, "put").mockResolvedValue(answer(company));
  const remove = vi.spyOn(apiClient, "delete").mockResolvedValue(answer());
  render(<FollowCompanyButton companyId={7} />);
  fireEvent.click(screen.getByRole("button", { name: "Follow this company", pressed: false }));
  fireEvent.click(await screen.findByRole("button", { name: "Following this company", pressed: true }));
  await screen.findByRole("button", { name: "Follow this company", pressed: false });
  expect(put).toHaveBeenCalledWith("/api/v1/jobseeker/followed-companies/7");
  expect(remove).toHaveBeenCalledWith("/api/v1/jobseeker/followed-companies/7");
});

it("shows a company that is already followed, and asks nothing for guests", async () => {
  const get = vi.spyOn(apiClient, "get").mockResolvedValue(answer(company));
  render(<FollowCompanyButton companyId={7} />);
  await screen.findByRole("button", { name: "Following this company" });
  cleanup();
  get.mockClear();
  document.cookie = "XSRF-TOKEN=; max-age=0";
  render(<FollowCompanyButton companyId={7} />);
  expect(get).not.toHaveBeenCalled();
});

it.each([
  [403, "Only jobseekers can follow companies."],
  [500, "This change could not be saved. Please try again."],
])("explains answer %i", async (status, message) => {
  vi.spyOn(apiClient, "get").mockRejectedValueOnce(refusal(status)).mockResolvedValue({});
  vi.spyOn(apiClient, "put").mockRejectedValue(refusal(status));
  render(<FollowCompanyButton companyId={7} />);
  fireEvent.click(screen.getByRole("button", { name: "Follow this company" }));
  expect((await screen.findByRole("alert")).textContent).toBe(message);
});

it("sends a guest to sign in and back to the company", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue(answer());
  vi.spyOn(apiClient, "put").mockRejectedValue(refusal(401));
  render(<FollowCompanyButton companyId={7} />);
  fireEvent.click(screen.getByRole("button", { name: "Follow this company" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/login?next=%2Fjobs%2Fcompanies%2F7"));

  expect(resolvePostAuthRedirect("jobseeker", "/jobs/companies/7")).toBe("/jobs/companies/7");
  expect(resolvePostAuthRedirect("jobseeker", "/jobs/companies/7/../../admin")).not.toContain("admin");
  expect(resolvePostAuthRedirect("jobseeker", "//evil.example/jobs/companies/7")).not.toContain("evil");
});

it("lists followed companies and lets people leave one", async () => {
  vi.spyOn(followedCompanies, "list").mockResolvedValue([company]);
  const set = vi.spyOn(followedCompanies, "set").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue([]);
  render(<FollowedCompanies />);
  expect((await screen.findByRole("link", { name: "Siam Foods" })).getAttribute("href")).toBe("/jobs/companies/7");
  fireEvent.click(screen.getByRole("button", { name: "Unfollow Siam Foods" }));
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  fireEvent.click(screen.getByRole("button", { name: "Unfollow Siam Foods" }));
  await screen.findByText(/You follow no companies yet/);
  expect(set).toHaveBeenLastCalledWith(7, false);
});

it("reports when the followed companies cannot be loaded", async () => {
  vi.spyOn(followedCompanies, "list").mockRejectedValue(new Error("Offline"));
  render(<FollowedCompanies />);
  expect((await screen.findByRole("alert")).textContent).toBe("The companies you follow could not be loaded.");
});

it("links similar jobs on the page the visitor is using, or shows nothing", () => {
  const job: JobListing = { id: 5, title: "Baker", employerName: "Siam Foods", location: "Bangkok", employmentType: "full_time",
    category: "Food", salary: { minimum: 20000, maximum: 25000, currency: "THB" }, publishedAt: "2026-12-26T00:00:00Z" };
  render(<SimilarJobs jobs={[job]} path="/jobseeker/browse" language="th" />);
  expect(screen.getByRole("heading", { name: "งานที่คล้ายกัน" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Baker" }).getAttribute("href")).toBe("/jobseeker/browse/5");
  cleanup();
  render(<SimilarJobs jobs={[]} path="/jobs" language="en" />);
  expect(screen.queryByRole("heading")).toBeNull();
});
