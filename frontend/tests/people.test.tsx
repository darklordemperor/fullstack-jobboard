// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { manageSavedResumes } from "@/features/applications/composition/applicationDependencies";
import { sharedProfiles, type PersonDetails, type SharedProfile } from "@/features/applications/infrastructure/http/LaravelSharedProfiles";
import { PeopleDirectory } from "@/features/applications/presentation/components/PeopleDirectory";
import { PersonProfile } from "@/features/applications/presentation/components/PersonProfile";
import { ProfileSharingForm } from "@/features/applications/presentation/components/ProfileSharingForm";
import { LoginForm } from "@/features/auth/presentation/components/LoginForm";
import { RegisterForm } from "@/features/auth/presentation/components/RegisterForm";
import { canAccessDashboardPath } from "@/features/auth/domain/navigation/roleNavigation";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import type { User } from "@/features/auth/domain/entities/User";
import { apiClient } from "@/infrastructure/http/apiClient";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const mali: SharedProfile = { id: 7, name: "Mali Srisuk", skills: ["Baking"], experience: "Five years in a hotel.", portfolioUrl: "https://example.com/mali", headline: "Baker · Siam Foods", province: "Chiang Mai", photoUrl: null, hasResume: true };
const details: PersonDetails = { ...mali, resume: { personal: { nameTh: "มะลิ ศรีสุข", nameEn: "Mali Srisuk" }, skills: [{ name: "Baking", level: "expert" }], about: { text: "Five years in a hotel." } } };
const resume = { id: 3, originalName: "mali.pdf", size: 1000, createdAt: "2026-12-26T00:00:00Z" };
const signIn = (role: User["role"], id = 1) => useAuthStore.setState({ user: { id, role } as User });
function refusal(status: number) {
  const error = new AxiosError("Refused");
  error.response = { status, statusText: "", data: {}, headers: {}, config: { headers: new AxiosHeaders() } };
  return error;
}
beforeEach(() => { vi.spyOn(manageSavedResumes, "list").mockResolvedValue([resume]); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); useAuthStore.setState({ user: null }); });

it("keeps a profile private until the jobseeker chooses who can see it", async () => {
  vi.spyOn(sharedProfiles, "sharing").mockResolvedValue({ visibility: "private", resumeId: null });
  const share = vi.spyOn(sharedProfiles, "share").mockRejectedValueOnce(new Error("Offline")).mockImplementation(async (choice) => choice);
  render(<ProfileSharingForm userId={7} />);
  expect((await screen.findByRole<HTMLInputElement>("radio", { name: "Private" })).checked).toBe(true);
  expect(screen.queryByLabelText("Resume to share")).toBeNull();
  expect(screen.queryByRole("link", { name: "See what others see" })).toBeNull();

  fireEvent.click(screen.getByRole("radio", { name: "Employers only" }));
  fireEvent.change(screen.getByLabelText("Resume to share"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Save who can see it" }));
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  fireEvent.click(screen.getByRole("button", { name: "Save who can see it" }));
  expect((await screen.findByRole("status")).textContent).toBe("Your sharing choice was saved.");
  expect(share).toHaveBeenLastCalledWith({ visibility: "employers", resumeId: 3 });
  expect(screen.getByRole("link", { name: "See what others see" }).getAttribute("href")).toBe("/dashboard/people/7");
});

it("loads the sharing choice again after a failure", async () => {
  vi.spyOn(sharedProfiles, "sharing").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue({ visibility: "everyone", resumeId: 3 });
  render(<ProfileSharingForm />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect((await screen.findByRole<HTMLInputElement>("radio", { name: "All users" })).checked).toBe(true);
  expect(screen.getByLabelText<HTMLSelectElement>("Resume to share").value).toBe("3");
});

it("lists shared profiles, searches and turns pages", async () => {
  const list = vi.spyOn(sharedProfiles, "list").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue({ items: [mali], page: 2, lastPage: 3, total: 41 });
  render(<PeopleDirectory search="bak" page={2} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect((await screen.findByRole("link", { name: "Mali Srisuk" })).getAttribute("href")).toBe("/dashboard/people/7");
  expect(list).toHaveBeenLastCalledWith("bak", 2);
  expect(screen.getByRole("link", { name: "Previous" }).getAttribute("href")).toBe("/dashboard/people?search=bak");
  expect(screen.getByRole("link", { name: "Next" }).getAttribute("href")).toBe("/dashboard/people?search=bak&page=3");
  fireEvent.change(screen.getByLabelText("Name, skill or experience"), { target: { value: " ทำขนม " } });
  fireEvent.submit(screen.getByRole("search"));
  expect(router.push).toHaveBeenCalledWith(`/dashboard/people?${new URLSearchParams({ search: "ทำขนม" })}`);
});

it.each([["", "Nobody shares a profile with you yet."], ["welder", "Nobody who shares a profile matches this search."]])("explains an empty list for “%s”", async (search, text) => {
  vi.spyOn(sharedProfiles, "list").mockResolvedValue({ items: [], page: 1, lastPage: 1, total: 0 });
  render(<PeopleDirectory search={search} page={1} />);
  await screen.findByText(text);
});

it("lets an employer write once per job", async () => {
  signIn("employer");
  vi.spyOn(sharedProfiles, "find").mockResolvedValue(details);
  vi.spyOn(sharedProfiles, "jobs").mockResolvedValue([{ id: 5, title: "Baker", sent: false }, { id: 6, title: "Cook", sent: true }]);
  const write = vi.spyOn(sharedProfiles, "write").mockRejectedValueOnce(refusal(429)).mockRejectedValueOnce(new Error("Offline")).mockResolvedValue();
  render(<PersonProfile id={7} />);
  expect((await screen.findByRole("link", { name: "Download resume" })).getAttribute("href")).toBe("/api/v1/people/7/resume");
  fireEvent.change(await screen.findByLabelText("Open job"), { target: { value: "5" } });
  expect(screen.queryByRole("option", { name: "Cook" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Come and bake with us." } });
  for (const text of ["wait an hour", "could not be sent"]) {
    fireEvent.submit(screen.getByRole("button", { name: "Send message" }).closest("form")!);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain(text));
  }
  fireEvent.submit(screen.getByRole("button", { name: "Send message" }).closest("form")!);
  expect((await screen.findByRole("status")).textContent).toBe("Your message was sent.");
  expect(write).toHaveBeenLastCalledWith(7, 5, "Come and bake with us.");
  expect(screen.getByText("You have no other open job to write about.")).toBeTruthy();
});

it("shows the owner their own page without a message form", async () => {
  signIn("jobseeker", 7);
  vi.spyOn(sharedProfiles, "find").mockResolvedValue({ ...details, resume: {}, skills: [], experience: null, portfolioUrl: null, hasResume: false });
  render(<PersonProfile id={7} />);
  expect((await screen.findByRole("link", { name: "Change who can see my profile" })).getAttribute("href")).toBe("/jobseeker/career-profile#sharing");
  expect(screen.queryByText("Write about a job")).toBeNull();
});

it("tells a private profile from a failed request", async () => {
  signIn("admin");
  const find = vi.spyOn(sharedProfiles, "find").mockRejectedValueOnce(refusal(404));
  render(<PersonProfile id={7} />);
  await screen.findByRole("heading", { name: "This profile is not shared with you." });
  cleanup();
  find.mockRejectedValueOnce(refusal(500)).mockResolvedValue(details);
  render(<PersonProfile id={7} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Mali Srisuk" });
});

it("talks to the documented addresses", async () => {
  const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: { jobs: [] } } });
  const put = vi.spyOn(apiClient, "put").mockResolvedValue({ data: { data: {} } });
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  await sharedProfiles.sharing();
  await sharedProfiles.list("bak", 2);
  await sharedProfiles.find(7);
  await sharedProfiles.jobs(7);
  await sharedProfiles.share({ visibility: "private", resumeId: null });
  await sharedProfiles.write(7, 5, "Hello there");
  expect(get.mock.calls.map(([path]) => path)).toEqual(["/api/v1/jobseeker/profile-sharing", "/api/v1/people", "/api/v1/people/7",
    "/api/v1/employer/people/7/messages", "/sanctum/csrf-cookie", "/sanctum/csrf-cookie"]);
  expect(put).toHaveBeenCalledWith("/api/v1/jobseeker/profile-sharing", { visibility: "private", resumeId: null });
  expect(post).toHaveBeenCalledWith("/api/v1/employer/people/7/messages", { listing: 5, message: "Hello there" });
});

it("opens people to every role but no other shared address", () => {
  for (const role of ["admin", "employer", "jobseeker"] as const) {
    expect(canAccessDashboardPath(role, "/dashboard/people")).toBe(true);
    expect(canAccessDashboardPath(role, "/dashboard/people/7")).toBe(true);
    expect(canAccessDashboardPath(role, "/dashboard/people/7/edit")).toBe(false);
  }
});

it.each([["sign-in", LoginForm], ["registration", RegisterForm]])("uses a background from the theme on the %s page", (_, Form) => {
  render(<Form />);
  const page = screen.getByRole("main");
  expect(page.className).toContain("bg-slate-50");
  expect(page.className).not.toMatch(/bg-\[#/);
});
