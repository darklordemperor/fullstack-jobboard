// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Browse from "@/app/(dashboard)/jobseeker/browse/page";
import { EmployerJobForm } from "@/features/employer/presentation/components/EmployerJobForm";
import { EmployerJobRequestError } from "@/features/employer/application/errors/EmployerJobRequestError";
import { dashboardApi } from "./dashboardTestApi";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
function fill(label: RegExp, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
function submit() { fireEvent.submit(document.querySelector("form")!); }

it.each([false, true])("saves a filtered job search with API rejection=%s", async failWrites => {
  const requests = dashboardApi({ failWrites });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  window.history.replaceState(null, "", "/jobseeker/browse?saveSearch=1");
  render(<Browse />);
  await screen.findByText("Senior Backend Engineer");
  fill(/^Search$/, "Engineer"); fill(/^Location/, "locations"); fill(/^Category/, "categories");
  const employment = screen.getByLabelText("Full-time");
  fireEvent.click(employment); fireEvent.click(employment); fireEvent.click(employment);
  fireEvent.click(screen.getByRole("button", { name: /Saved only/ }));
  await screen.findByText(/Showing only roles/);
  fireEvent.click(screen.getByRole("button", { name: "Show all published roles" }));
  fill(/^Sort by/, "salary_desc");
  expect(window.location.search).toContain("sort=salary_desc");
  fill(/^Date posted/, "7");
  expect(window.location.search).toContain("postedWithinDays=7");
  fireEvent.submit(screen.getByLabelText("Search name").closest("form")!);
  await screen.findByText("Give this search a name.");
  fill(/^Search name/, "Engineering roles");
  fireEvent.click(screen.getByRole("button", { name: "Save search" }));
  await screen.findByText(failWrites ? "Change rejected" : "Search saved.");
  expect(requests.find(r => r.method === "post" && r.url.endsWith("/saved-searches"))?.body).toMatchObject({
    name: "Engineering roles", filters: { keyword: "Engineer", location: "locations", category: "categories", employmentTypes: ["full_time"] },
  });
});

it("validates a new listing, edits screening questions and exposes server field errors", async () => {
  const save = vi.fn().mockRejectedValueOnce(new EmployerJobRequestError("Validation failed", 422, {
    title: ["Title taken"], unknown: ["Ignore"], location: [],
  })).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  render(<EmployerJobForm submitLabel="Save draft" onSubmit={save} />);
  submit(); await screen.findByText("Title is required.");
  fill(/^Job title/, "Engineer"); fill(/^Location/, "Bangkok"); fill(/^Category/, "Engineering");
  fill(/^Description/, "Build reliable application services and maintain the team's frontend test suite.");
  fill(/^Employment type/, "remote"); fill(/^Minimum salary/, "3000"); fill(/^Maximum salary/, "2000");
  fill(/^Hiring target/, "2"); fill(/^Application deadline/, "2032-01-01");
  fireEvent.click(screen.getByText("Add screening question"));
  submit(); await screen.findByText(/Maximum salary must/);
  fill(/^Maximum salary/, "4000"); fill(/^Question 1/, "When can you start?");
  fireEvent.click(screen.getByLabelText("Required"));
  fireEvent.click(screen.getByText("Add screening question"));
  fireEvent.click(screen.getByRole("button", { name: "Remove question 2" }));
  await act(async () => { submit(); });
  await screen.findByText("Title taken");
  submit(); await screen.findByText("The job listing could not be saved. Please try again.");
  submit();
  await waitFor(() => expect(save).toHaveBeenCalledTimes(3));
  expect(save.mock.lastCall?.[0]).toMatchObject({ title: "Engineer", hiringTarget: 2, employmentType: "remote" });
});
