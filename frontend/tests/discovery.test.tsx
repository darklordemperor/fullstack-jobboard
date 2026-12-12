// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Recommendations } from "@/features/jobs/presentation/components/Recommendations";
import { Deadline } from "@/features/jobs/presentation/components/Deadline";
import { readPublicJobSearch, publicJobSearchHref } from "@/features/jobs/presentation/publicJobSearch";
import { apiClient } from "@/infrastructure/http/apiClient";
import { jobPosting } from "@/features/jobs/presentation/jobPosting";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

it("retries ranking, shows reasons, bookmarks and dismisses an item", async () => {
  const job = { id: 9, title: "Engineer", salary: {minimum: 10, maximum: 20, currency: "THB"}, reasons: ["skills","mode"], score: 40 };
  const get = vi.spyOn(apiClient, "get").mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({data:{data:{items:[job,{ ...job, id: 10, score: 0, reasons: [] }]}}})
    .mockResolvedValueOnce({}).mockResolvedValueOnce({data:{data:{items:[]}}});
  const remove = vi.spyOn(apiClient, "delete").mockResolvedValue({});
  const toggle = vi.fn();
  render(<Recommendations saved={[10]} pending={[]} toggle={toggle} />);
  fireEvent.click(screen.getByText("Recommended for you"));
  fireEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText("40% Match")).toBeTruthy();
  expect(screen.getByText(/Skills or keywords/)).toBeTruthy();
  expect(screen.getByText("Recently published")).toBeTruthy();
  expect(screen.getByText("Remove bookmark")).toBeTruthy();
  fireEvent.click(screen.getByText("Save job"));
  expect(toggle).toHaveBeenCalledWith(9);
  fireEvent.click(screen.getAllByText("Not interested")[0]);
  await waitFor(() => expect(remove).toHaveBeenCalledWith("/api/v1/jobseeker/recommendations/9"));
  expect(await screen.findByText("No more recommendations right now.")).toBeTruthy();
  expect(get).toHaveBeenCalledWith("/sanctum/csrf-cookie");
});

it("changes the badge at Bangkok midnight, including an expired listing", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T16:59:30Z"));
  const view = render(<Deadline date="2027-01-01" language="en" />);
  expect(screen.getByText("Closes today")).toBeTruthy();
  view.rerender(<Deadline date="2027-01-03" language="en" />);
  expect(screen.getByText("Days left: 2")).toBeTruthy();
  view.rerender(<Deadline date="2027-01-12" language="th" />);
  expect(screen.getByText(/11/)).toBeTruthy();
  view.rerender(<Deadline date="2026-12-31" language="en" />);
  expect(view.container.textContent).toBe("");
});

it.each(["remote","hybrid","onsite"])("preserves %s with independent type and window", workMode => {
  const filters = readPublicJobSearch({workMode,employmentType:"temporary",closingWithinDays:"14",sort:"closing_soon"});
  expect(filters).toMatchObject({workMode, employmentTypes:["temporary"],closingWithinDays:14,sort:"closing_soon"});
  const href = publicJobSearchHref(filters,2);
  expect(href).toContain("closingWithinDays=14");
  expect(href).toContain("workMode=" + workMode);
});

it("exports a remote internship without inventing an expiration", () => {
  const source = { id: 1, employerName:"Name", company:{id:2,name:"Company"}, title:"Job",description:"Team",category:"IT",
    status:"published",location:"Bangkok",employmentType:"internship",workMode:"remote",createdAt:"",updatedAt:"",publishedAt:"2026-12-01",
    salary:{minimum:10,maximum:20,currency:"THB"} } as const;
  const data = JSON.parse(jobPosting(source)!);
  expect(data).toMatchObject({employmentType:"INTERN",jobLocationType:"TELECOMMUTE",hiringOrganization:{name:"Company"}});
  expect(data.validThrough).toBeUndefined();
});

import {notificationPreferences} from "@/features/notifications/composition/notificationDependencies";
import SavedSearchesPage from "@/app/(dashboard)/jobseeker/saved-searches/page";
import { savedJobSearches, type SavedJobSearch } from "@/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository";
import RecruiterWorkdayPage from "@/app/(dashboard)/employer/workday/page";

const saved: SavedJobSearch = { id: 77, name: "Design team", digestEnabled: true, url: "/jobseeker/browse", lastDigestOn: "2026-12-09",
  filters: {workMode:"hybrid",closingWithinDays:3,sort:"closing_soon",employmentTypes:["internship"]},
  delivery:{frequency:"weekly", channel:"both", timezone:"Asia/Bangkok", time:"10:30"} };

it.each([["instant","email"],["weekly","both"],["daily","in_app"]])("saves %s preferences for just one saved search", async (frequency,channel) => {
  vi.spyOn(savedJobSearches,"list").mockResolvedValue([saved]);
  const patch = vi.spyOn(savedJobSearches,"setDigest").mockResolvedValue(saved);
  vi.spyOn(notificationPreferences,"get").mockResolvedValue({timezone:"Asia/Bangkok"} as Awaited<ReturnType<typeof notificationPreferences.get>>);
  render(<SavedSearchesPage />);
  await screen.findByText("Last digest · 2026-12-09");
  fireEvent.click(screen.getByText("Delivery settings"));
  fireEvent.change(screen.getByLabelText("Frequency"),{target:{value:frequency}});
  fireEvent.change(screen.getByLabelText("Channel"),{target:{value:channel}});
  fireEvent.click(screen.getByText("Save and enable"));
  await waitFor(() => expect(patch).toHaveBeenCalledWith(77,true,{...saved.delivery,frequency,channel}));
});

it("recovers from unavailable saved searches, rejected updates and removal errors",async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function (value="") { this.open = false; this.returnValue=value; this.dispatchEvent(new Event("close")); };
  vi.spyOn(savedJobSearches,"list").mockRejectedValueOnce("busy").mockResolvedValue([saved]);
  vi.spyOn(savedJobSearches,"setDigest").mockRejectedValueOnce("offline").mockResolvedValue({ ...saved,digestEnabled:false });
  vi.spyOn(savedJobSearches,"remove").mockRejectedValueOnce("offline").mockResolvedValue(undefined);
  vi.spyOn(notificationPreferences,"get").mockResolvedValue({timezone:"Asia/Bangkok"} as Awaited<ReturnType<typeof notificationPreferences.get>>);
  render(<SavedSearchesPage />);
  fireEvent.click(await screen.findByText("Try again"));
  fireEvent.click(await screen.findByText("Turn off digest"));
  await screen.findByText("This preference could not be saved.");
  fireEvent.click(screen.getByText("Turn off digest"));
  await screen.findByText("Daily digest off");
  fireEvent.click(screen.getByText("Remove"));
  await screen.findByText("Remove search");
  act(()=>screen.getByRole<HTMLDialogElement>("dialog").close("confirm"));
  await screen.findByText("The search could not be removed.");
  fireEvent.click(screen.getByText("Remove"));
  await screen.findByText("Remove search");
  act(()=>screen.getByRole<HTMLDialogElement>("dialog").close("confirm"));
  await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
});

it.each(["remote","onsite","hybrid"])("preserves closing window when editing %s search",async workMode => {
  vi.spyOn(savedJobSearches,"list").mockResolvedValue([saved]);
  const edit = vi.spyOn(savedJobSearches,"replace").mockResolvedValue(saved);
  vi.spyOn(notificationPreferences,"get").mockResolvedValue({timezone:"Asia/Bangkok"} as Awaited<ReturnType<typeof notificationPreferences.get>>);
  render(<SavedSearchesPage />);
  fireEvent.click(await screen.findByText("Edit saved search"));
  fireEvent.change(screen.getByLabelText("Work mode"),{target:{value:workMode}});
  fireEvent.click(screen.getByText("Save changes"));
  await waitFor(()=>expect(edit).toHaveBeenCalledWith(77, { name:"Design team", filters:expect.objectContaining({workMode, closingWithinDays:3, sort:"closing_soon"}) }));
});

it.each([true,false])("saves owner assignment rules with rejection=%s",async rejected => {
  const data = {date:"2026-12-01",assigned:[],unassigned:[{ applicationId:5, applicant:"Mai",jobTitle:"QA" }],waitingForReply:[],interviews:[],pendingOffers:[],
    assignment:{enabled:true,automatic:false,hours:12},canConfigureStageLimits:true};
  vi.spyOn(apiClient,"get").mockImplementation(async url => ({data:{data:url.endsWith("availability")?null:data}}));
  const put = vi.spyOn(apiClient,"put").mockResolvedValue({});
  if(rejected) put.mockRejectedValueOnce(new Error("refused"));
  render(<RecruiterWorkdayPage />);
  expect((await screen.findByText("Mai · QA")).getAttribute("href")).toBe("/employer/applications/5");
  fireEvent.click(screen.getByLabelText(/When alerts are enabled/));
  fireEvent.click(screen.getByText("Save assignment rules"));
  await waitFor(()=>expect(put).toHaveBeenCalledWith("/api/v1/employer/workday/assignment",{enabled:true,automatic:true,hours:12}));
  await screen.findByText(rejected ? "Could not save assignment rules." : "Assignment rules saved.");
});
