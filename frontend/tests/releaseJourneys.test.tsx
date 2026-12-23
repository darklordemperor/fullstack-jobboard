// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
import { DashboardRoleGuard } from "@/features/auth/presentation/components/DashboardRoleGuard";
import { HistorySetting } from "@/features/auth/presentation/components/HistorySetting";
import { RecentViews, recordView } from "@/features/jobs/presentation/components/RecentViews";
import { OnboardingTemplateEditor } from "@/features/employer/presentation/components/OnboardingTemplateEditor";

const replace=vi.fn(), loadUser=vi.fn();
const session={user:null as null|{role:string},status:"guest",isLoading:false,loadUser};
vi.mock("next/navigation",()=>({useRouter:()=>({replace}),usePathname:()=>"/employer/jobs"}));
vi.mock("@/features/auth/presentation/hooks/useAuth",()=>({useAuth:()=>session}));
it("protects workspace content during session changes",()=>{
  const guard=<DashboardRoleGuard>Private workspace</DashboardRoleGuard>;
  const view=render(guard);
  expect(replace).toHaveBeenCalledWith("/login?next=%2Femployer%2Fjobs");
  const update=()=>view.rerender(<DashboardRoleGuard>Private workspace</DashboardRoleGuard>);
  session.status="loading"; session.isLoading=true; update();
  screen.getByText(/Checking your session/);
  session.status="unavailable"; update(); fireEvent.click(screen.getByText("Try again"));
  expect(loadUser).toHaveBeenCalledOnce();
  session.status="authenticated"; session.user={role:"jobseeker"}; update();
  screen.getByText("Continue to workspace");
  expect(screen.queryByText("Private workspace")).toBeNull();
  session.user.role="employer"; update(); screen.getByText("Private workspace");
});
it("retries history preferences and confirms the persisted choice",async()=>{
  vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValue({data:{data:{enabled:true}}});
  vi.spyOn(apiClient,"put").mockResolvedValue({data:{data:{enabled:false}}});
  render(<HistorySetting/>);
  fireEvent.click(screen.getByText("Viewing history"));
  fireEvent.click(await screen.findByText("Retry"));
  const box=await screen.findByRole("checkbox") as HTMLInputElement;
  fireEvent.click(box);
  await waitFor(()=>expect(box.checked).toBe(false));
  fireEvent.click(screen.getByText("Viewing history"));
});
it("removes one view then clears the rest, even after a failed initial fetch",async()=>{
  const rows=[{id:1,title:"Designer",active:true},{id:2,title:"Manager",active:false}];
  vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockImplementation(async()=>({data:{data:{items:[...rows]}}}));
  const remove=vi.spyOn(apiClient,"delete").mockImplementation(async()=>{rows.shift();return {};});
  vi.spyOn(apiClient,"put").mockRejectedValueOnce(new Error());
  render(<RecentViews/>);
  fireEvent.click(screen.getByText("Recently viewed"));
  fireEvent.click(await screen.findByText("Retry"));
  expect((await screen.findByText("Designer")).getAttribute("href")).toBe("/jobseeker/browse/1");
  screen.getByText(/Manager · Closed/);
  fireEvent.click(screen.getAllByText("Remove")[0]);
  await waitFor(()=>expect(screen.queryByText("Designer")).toBeNull());
  fireEvent.click(screen.getByText("Clear history"));
  await screen.findByText("No recent views");
  expect(remove).toHaveBeenLastCalledWith("/api/v1/jobseeker/recent");
  await recordView(1);
});
it("preserves onboarding edits across save errors",async()=>{
  const response={data:{data:{tasks:[{title:"Intro",responsible:"employer",daysAfterAcceptance:1}]}}};
  vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValue(response);
  const save=vi.spyOn(apiClient,"put").mockRejectedValueOnce(new Error()).mockResolvedValue(response);
  render(<OnboardingTemplateEditor/>);
  fireEvent.click(await screen.findByText("Try again"));
  fireEvent.change(await screen.findByDisplayValue("Intro"),{target:{value:" Welcome "}});
  for(const value of ["jobseeker","employer"])fireEvent.change(screen.getByRole("combobox"),{target:{value}});
  for(const value of ["","3"])fireEvent.change(screen.getByRole("spinbutton"),{target:{value}});
  fireEvent.click(screen.getByText("Add task"));
  fireEvent.click(screen.getByLabelText("Remove task 2"));
  fireEvent.click(screen.getByText("Save template"));
  await screen.findByRole("alert");
  screen.getByDisplayValue("Welcome");
  fireEvent.click(screen.getByText("Save template"));
  await screen.findByText("Onboarding template saved.");
  expect(save).toHaveBeenLastCalledWith(expect.any(String),{tasks:[{title:"Welcome",responsible:"employer",daysAfterAcceptance:3}]});
});

import { InterviewFeedbackPanel } from "@/features/interviews/presentation/components/InterviewFeedbackPanel";
import { RecruiterNotes } from "@/features/applications/presentation/components/RecruiterNotes";
import { recruiterNotes } from "@/features/applications/composition/applicationDependencies";
import RecruiterWorkdayPage from "@/app/(dashboard)/employer/workday/page";

it("retries feedback, preserves a revision across pages and handles an empty history",async()=>{
  const history=(currentPage:number)=>({data:{data:{items:[],myLatest:{score:4,body:"First revision"},pagination:{lastPage:2,currentPage}}}});
  vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValueOnce(history(1)).mockResolvedValueOnce({data:{data:{criteria:[],cards:[],templates:[]}}}).mockResolvedValueOnce(history(2)).mockResolvedValue(history(1));
  render(<InterviewFeedbackPanel interviewId={7}/>);
  fireEvent.click(screen.getByText("Private interview feedback"));
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText("No feedback yet.");
  fireEvent.change(screen.getByDisplayValue("First revision"),{target:{value:"Updated"}});
  fireEvent.click(screen.getByText("Next"));
  await waitFor(()=>expect((screen.getByText("Previous") as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByText("Previous"));
  await waitFor(()=>expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false));
  screen.getByDisplayValue("Updated");
  fireEvent.click(screen.getByText("Private interview feedback"));
});
it("paginates private notes and surfaces validation and transport errors",async()=>{
  vi.spyOn(recruiterNotes,"list").mockRejectedValueOnce(new Error()).mockImplementation(async(_,currentPage)=>({items:[],pagination:{currentPage,lastPage:2,perPage:1,total:2}}));
  vi.spyOn(recruiterNotes,"add").mockRejectedValueOnce(new Error()).mockRejectedValue({isAxiosError:true,response:{data:{message:"Archived"}}});
  const form=render(<RecruiterNotes applicationId={2}/>).container.querySelector("form")!;
  fireEvent.click(await screen.findByText("Try again"));
  fireEvent.click(await screen.findByText("Next notes"));
  fireEvent.click(await screen.findByText("Previous notes"));
  await screen.findByText("No notes yet.");
  fireEvent.submit(form);
  screen.getByText(/Enter a note/);
  fireEvent.change(screen.getByRole("textbox"),{target:{value:"Follow up"}});
  fireEvent.submit(form); await screen.findByText(/note could not be saved/);
  fireEvent.submit(form); await screen.findByText("Archived");
  fireEvent.change(screen.getByRole("textbox"),{target:{value:"Follow up again"}});
  fireEvent.submit(form); await waitFor(()=>expect(recruiterNotes.add).toHaveBeenCalledTimes(3));
  const [first,retry,edited]=vi.mocked(recruiterNotes.add).mock.calls.map(([,note])=>note);
  expect(retry).toEqual(first);
  expect(edited.body).toBe("Follow up again");
  expect(edited.clientKey).not.toBe(first.clientKey);
});
it("shows assignment causes and distinguishes unlimited from paused capacity",async()=>{
  const data={date:"2026-12-01",assigned:[],unassigned:[],waitingForReply:[],interviews:[],pendingOffers:[],
    canConfigureStageLimits:true,stageLimits:{submitted:1,reviewing:2,shortlisted:3},
    workloads:[{id:1,name:"A",active:0,capacity:0},{id:2,name:"B",active:1,capacity:null}],
    decisions:["capacity","least_loaded","unavailable","manual","least_loaded"].map((code,i)=>({code,application_id:i+1,reason:"Chosen",recruiterName:i===1?"Pat":null}))};
  vi.spyOn(apiClient,"get").mockImplementation(async url=>({data:{data:url.endsWith("availability")?null:data}}));
  const put=vi.spyOn(apiClient,"put").mockResolvedValue({});
  render(<RecruiterWorkdayPage/>);
  fireEvent.click(await screen.findByText("Assignment decisions"));
  screen.getByText(/Former recruiter/);
  fireEvent.click(screen.getByText("Save assignment rules"));
  await waitFor(()=>expect(put).toHaveBeenCalledWith(expect.any(String),expect.objectContaining({capacities:{"1":0,"2":null}})));
});
