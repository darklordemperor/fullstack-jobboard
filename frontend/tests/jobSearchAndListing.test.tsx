// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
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
  expect(screen.queryByText(/Laravel API data/)).toBeNull();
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

it("offers private notes only once the account is known, so an open section never closes itself", async () => {
  dashboardApi();
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  useAuthStore.setState({ user: null });
  render(<Browse />);
  await screen.findByText("Senior Backend Engineer");
  expect(screen.queryByText("Private bookmark notes")).toBeNull();
  act(() => useAuthStore.setState({ user: { id: 1, email: "a@example.test", name: "A", role: "jobseeker", emailVerified: true, createdAt: "2026-01-01" } }));
  expect(screen.getByText("Private bookmark notes")).toBeTruthy();
  act(() => useAuthStore.setState(useAuthStore.getInitialState()));
});

it("validates a new listing, edits screening questions and exposes server field errors", async () => {
  const save = vi.fn().mockRejectedValueOnce(new EmployerJobRequestError("Validation failed", 422, {
    title: ["Title taken"], unknown: ["Ignore"], location: [],
  })).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  render(<EmployerJobForm submitLabel="Save draft" onSubmit={save} />);
  submit(); await screen.findByText("Title is required.");
  fill(/^Job title/, "Engineer"); fill(/^Location/, "Bangkok"); fill(/^Category/, "Engineering");
  fill(/^Description/, "Build reliable application services and maintain the team's frontend test suite.");
  fill(/^Employment type/, "full_time"); fill(/^Work mode/, "remote"); fill(/^Minimum salary/, "3000"); fill(/^Maximum salary/, "2000");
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
  expect(save.mock.lastCall?.[0]).toMatchObject({ title: "Engineer", hiringTarget: 2, employmentType: "full_time", workMode: "remote" });
});

import { searchJobs, getJobListing } from "@/features/jobs/composition/jobDependencies";
import { useSavedJobsStore } from "@/features/jobs/presentation/store/savedJobsStore";

it("retries a failed search and compares saved listings across results", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  window.history.replaceState(null, "", "/jobseeker/browse?location=Rayong&category=Engineering&workMode=hybrid&closingWithinDays=7&sort=closing_soon");
  const jobs = [1,2,3,4].map(id => ({id,title:"Engineer "+id,location:"Rayong",employerName:"Lab",employmentType:"full_time" as const,
    workMode:"hybrid" as const,category:"Engineering",salary:{minimum:100,maximum:200,currency:"THB"},publishedAt:"2026-12-01",applicationDeadline:"2030-02-01"}));
  const search = vi.spyOn(searchJobs,"execute").mockRejectedValueOnce(new Error("offline")).mockImplementation(async filters => ({
    items:jobs, facets:{employmentTypes:[],categories:[],locations:[]}, pagination:{currentPage:filters.page,perPage:4,lastPage:2,total:8}
  }));
  const details = vi.spyOn(getJobListing,"execute").mockImplementation(async id => {
    if(id===1) throw {response:{status:410}};
    return {...jobs[id-1],status:"published",createdAt:"",updatedAt:"",description:"Developer"};
  });
  const state = useSavedJobsStore.getState();
  const toggle = vi.fn();
  useSavedJobsStore.setState({savedJobIds:[1,2,3,4],status:"ready",toggleSavedJob:toggle});
  try {
    render(<Browse />);
    fireEvent.click(await screen.findByText("Try again"));
    await screen.findByText("Engineer 1");
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({workMode:"hybrid",closingWithinDays:7,sort:"closing_soon"}));
    fireEvent.click(screen.getByText("Next"));
    await waitFor(()=>expect(search).toHaveBeenLastCalledWith(expect.objectContaining({page:2})));
    fireEvent.click(await screen.findByText("Previous"));
    await waitFor(()=>expect(search).toHaveBeenLastCalledWith(expect.objectContaining({page:1})));
    fill(/^Maximum starting salary/,"90000");
    fill(/^Desired minimum salary/,"60000");
    fill(/^Maximum starting salary/,"");
    fill(/^Desired minimum salary/,"");
    fill(/^Work mode/,"onsite");
    expect(location.search).toContain("workMode=onsite");
    fill(/^Application deadline/,"");
    expect(location.search).not.toContain("closingWithinDays");
    const savedOnly = screen.getByRole<HTMLButtonElement>("button",{name:/Saved only/});
    act(()=>useSavedJobsStore.setState({pendingJobIds:[4]}));
    expect(savedOnly.disabled).toBe(true);
    act(()=>useSavedJobsStore.setState({pendingJobIds:[]}));
    fireEvent.click(savedOnly);
    const checks = await screen.findAllByLabelText(/Compare job/);
    checks.slice(0,3).forEach(box=>fireEvent.click(box));
    expect((checks[3] as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(await screen.findByText("Remove from comparison"));
    expect((checks[3] as HTMLInputElement).disabled).toBe(false);
    fireEvent.click(checks[1]);
    fireEvent.click(screen.getAllByLabelText("Remove bookmark")[0]);
    expect(toggle).toHaveBeenCalledWith(1);
  } finally {
    cleanup();
    useSavedJobsStore.setState(state);
    search.mockRestore();
    details.mockRestore();
  }
});
