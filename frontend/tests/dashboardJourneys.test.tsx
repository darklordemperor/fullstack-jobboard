// @vitest-environment jsdom
import { act, fireEvent, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
import { contractResponse } from "./contractResponses";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  useParams: () => ({ id: "42" }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const pages = import.meta.glob<{ default: ComponentType }>("../src/app/**/page.tsx");
const cases = [
  ["admin/dashboard", "/admin/dashboard", "Platform dashboard", "Analytics could not be loaded"],
  ["admin/audit-log", "/admin/audit-entries", "Admin audit log", "Network unavailable"],
  ["admin/listing-reports/[id]", "/admin/job-listing-reports/42", "Back", "Network unavailable"],
  ["admin/moderation-appeals", "/admin/moderation-appeals", "Moderation appeals", "Could not load this section."],
  ["employer/moderation-appeals", "/employer/job-listings/appeals", "Moderation appeals", "Could not load this section."],
  ["employer/jobs/hiring-report", "/employer/job-listings/hiring-report", "Workspace hiring report", "Network unavailable"],
  ["employer/jobs/[id]/hiring-report", "/employer/job-listings/42/hiring-report", "Hiring report", "Network unavailable"],
  ["employer/jobs/[id]/preview", "/employer/job-listings/42", "Candidate preview", "This listing could not be opened"],
  ["jobseeker/browse/[id]", "/job-listings/42", "Back to job search", "Job listing unavailable"],
  ["jobseeker/applications/[id]", "/job-applications/42", "Senior Backend Engineer", "The application could not be loaded"],
  ["employer/applications/[id]", "/job-applications/42", "Senior Backend Engineer", "The application could not be loaded"],
  ["admin/listing-reports", "/admin/job-listing-reports", "Listing reports", "Network unavailable"],
  ["admin/operations", "/admin/operations", "Operations", "Operations status could not be refreshed"],
  ["dashboard/notifications", "/notifications", "Notifications", "Notification history could not be loaded"],
  ["employer/company-profile", "/employer/company-profile", "Company profile", "The company profile could not be loaded"],
  ["employer/interviews", "/employer/interviews", "Interview schedule", "Interviews could not be loaded"],
  ["employer/jobs", "/employer/job-listings", "Manage job posts", "We could not load your job listings"],
  ["employer/jobs/[id]/applicants", "/employer/job-listings/42/applications", "Applicant pipeline", "Applicants could not be loaded"],
  ["employer/jobs/[id]/edit", "/employer/job-listings/42", "Edit job listing", "Unable to open this listing"],
  ["employer/team", "/employer/team", "Recruiting team", "The recruiting team could not be loaded"],
  ["jobseeker/applications", "/jobseeker/applications", "My applications", "Your application history could not be loaded"],
  ["jobseeker/browse", "/job-listings", "Browse Jobs", "We could not load job listings"],
  ["jobseeker/career-profile", "/jobseeker/online-resume", "Career profile", "Your resume could not be loaded"],
  ["jobseeker/career-profile/preview", "/jobseeker/online-resume", "Resume preview", "Your resume could not be loaded"],
  ["jobseeker/interviews", "/jobseeker/interviews", "My interviews", "Your interview schedule could not be loaded"],
  ["jobseeker/resumes", "/jobseeker/resumes", "Resume library", "Your library could not be loaded"],
  ["jobseeker/saved-searches", "/jobseeker/saved-searches", "Saved searches", "Network unavailable"],
] as const;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

for (const mode of ["empty", "populated", "minimal", "failure"] as const) {
  it.each(cases)(mode + " response for %s", async (route, endpoint, heading, error) => {
    if (route === "jobseeker/browse/[id]") vi.spyOn(apiClient, "put").mockResolvedValue({ data: {} });
    const unresolved: string[] = [];
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const get = vi.spyOn(apiClient, "get").mockImplementation(async url => {
      if (mode === "failure") throw new Error("Network unavailable");
      try { return { data: contractResponse("get", url, mode) }; }
      catch (reason) { unresolved.push(url); throw reason; }
    });
    const { default: Page } = await pages["../src/app/(dashboard)/" + route + "/page.tsx"]();
    window.history.replaceState(null, "", "/" + route.replace("[id]", "42"));
    await act(async () => {
      render(route.endsWith("/applications/[id]")
        ? <JobApplicationDetailView applicationId={42} viewerRole={route.startsWith("employer") ? "employer" : "jobseeker"} />
        : <Page />);
    });
    await waitFor(() => expect(get.mock.calls.some(([url]) => url.split("?")[0] === "/api/v1" + endpoint)).toBe(true));
    if (mode === "failure") {
      expect(document.body.textContent).toContain(error);
    } else {
      expect(unresolved).toEqual([]);
      expect(document.body.textContent).toContain(heading);
      expect(document.body.textContent).not.toContain(error);
      expect(screen.queryAllByRole("alert").map(node => node.textContent).filter(Boolean)).toEqual([]);
    }
  });
}

for (const failure of [false,true]){
 it.each(cases.filter(([route])=>!route.endsWith("applications/[id]")))("ignores late responses after leaving %s (failure="+failure+")",async(route,endpoint)=>{
   vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
   let release!:()=>void;
   const gate=new Promise<void>(resolve=>{release=resolve;});
   const read=vi.spyOn(apiClient,"get").mockImplementation(async url=>{
     await gate;
     if(failure)throw new Error("Late rejection");
     return {data:contractResponse("get",url,"populated")};
   });
   const put=vi.spyOn(apiClient,"put").mockResolvedValue({});
   const {default:Page}=await pages["../src/app/(dashboard)/"+route+"/page.tsx"]();
   window.history.replaceState(null,"","/"+route.replace("[id]","42"));
   const view=render(<Page/>);
   await waitFor(()=>expect(read.mock.calls.some(([url])=>url.split("?")[0]==="/api/v1"+endpoint)).toBe(true));
   view.unmount();
   const destination=window.location.href;
   await act(async()=>{release();await gate;});
   expect(window.location.href).toBe(destination);
   expect(navigation.push).not.toHaveBeenCalled();
   expect(put).not.toHaveBeenCalled();
   expect(screen.queryByRole("alert")).toBeNull();
 });
}

it("preserves application history filters during pagination and normalizes searches",async()=>{
  window.history.replaceState(null,"","/jobseeker/applications");
  vi.spyOn(apiClient,"get").mockImplementation(async url=>{
    const data=contractResponse("get",url,url.endsWith("/jobseeker/applications")?"populated":"empty");
    if(url.endsWith("/jobseeker/applications"))(data as {data:{pagination:{lastPage:number}}}).data.pagination.lastPage=3;
    return {data};
  });
  const {default:Page}=await pages["../src/app/(dashboard)/jobseeker/applications/page.tsx"]();
  const view=render(<Page/>);
  const next=await screen.findByText("Next");
  fireEvent.click(next);
  expect(window.location.search).toContain("page=2"); view.rerender(<Page/>);
  fireEvent.click(await screen.findByText("Previous"));
  fireEvent.change(screen.getByLabelText("Filter application history by status"),{target:{value:"submitted"}});
  expect(window.location.search).toContain("submitted"); view.rerender(<Page/>);
  const search=screen.getByLabelText("Search application history");
  fireEvent.change(search,{target:{value:" QA "}});
  await waitFor(()=>expect(window.location.search).toContain("QA"));
  view.rerender(<Page/>); fireEvent.click(screen.getByText("Clear"));
  expect((search as HTMLInputElement).value).toBe("");
});
