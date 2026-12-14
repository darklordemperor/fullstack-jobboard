// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApplicantPipeline } from "@/features/applications/presentation/components/ApplicantPipeline";
import { type JobApplicationPage } from "@/features/applications/domain/entities/JobApplication";
import { dashboardApi } from "./dashboardTestApi";

afterEach(cleanup);
function openPipeline() {
  const move = vi.fn().mockResolvedValue(true);
  render(<ApplicantPipeline listingId={42} selectedStage="submitted" search="Jane" revision={0} updatingId={null} onMove={move} />);
  return move;
}
it("loads additional candidates, compares selected candidates and clears the comparison on deselection", async () => {
  let rejectNext = true;
  const requests = dashboardApi({ respond(req, body) {
    if (req.url.endsWith("/comparison")) return { data: [{ id: 1, name: "Jane", experience: null, answers: [{ prompt: "Start?", answer: null }], outcomes: [], feedback: [{ reviewer: "HR", score: 4, reason: "Good match" }] }] };
    if (req.url.endsWith("/applications")) {
      const page = (body as { data: JobApplicationPage }).data;
      const more = req.params.page === 2;
      if (more && rejectNext) { rejectNext = false; throw new Error("Retry page"); }
      page.pagination = { currentPage: more ? 2 : 1, lastPage: 2, perPage: 1, total: 2 };
      if (more) { page.items[0].id++; page.items[0].applicant.name = "Alex"; }
    }
    return body;
  } });
  openPipeline();
  fireEvent.click(await screen.findByRole("button", { name: "Show more" }));
  await screen.findByText(/More applicants could not be loaded/);
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  fireEvent.click(await screen.findByLabelText("Compare Alex"));
  fireEvent.click(screen.getByLabelText(/Compare Jane/));
  fireEvent.click(screen.getByRole("button", { name: "Compare candidates (2/3)" }));
  const region = await screen.findByRole("region", { name: "Candidate comparison" });
  expect(region.textContent).toContain("Good match");
  expect(requests.find(r => r.url.endsWith("/comparison"))?.params.ids).toHaveLength(2);
  fireEvent.click(screen.getByLabelText("Compare Alex"));
  expect(screen.queryByRole("region", { name: "Candidate comparison" })).toBeNull();
});
it.each([false, true])("updates assignment and moves an applicant with assignment rejection=%s", async failWrites => {
  dashboardApi({ failWrites, respond(req, body) {
    if (req.url.endsWith("/assignees")) return { data: { items: [{ id: 8, name: "HR" }] } };
    return body;
  } });
  const move = openPipeline();
  fireEvent.click(await screen.findByLabelText("My assignments"));
  const recruiter = await screen.findByLabelText(/Recruiter for/);
  fireEvent.change(recruiter, { target: { value: "8" } });
  fireEvent.click(screen.getByRole("button", { name: "Save assignment" }));
  await screen.findByText(failWrites ? /Assignment could not be saved/ : /Assignment saved for/);
  const target = await screen.findByLabelText(/Move Jane/);
  fireEvent.change(target, { target: { value: "reviewing" } });
  fireEvent.click(within(target.closest("form")!).getByRole("button", { name: "Move" }));
  await screen.findByText(/moved to Reviewing/);
  expect(move).toHaveBeenCalledWith(73, "reviewing");
});
it("retries failed stage loads and shows an empty stage", async () => {
  let first = true;
  dashboardApi({ mode: "empty", respond(req, body) {
    if (first && req.url.endsWith("/applications")) { first = false; throw new Error("offline"); }
    return body;
  } });
  openPipeline();
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No matching applicants.")).toBeTruthy();
});

it("retries recruiter lookup and clears an unavailable assignee",async()=>{
  let offline=true;
  dashboardApi({respond(req,body){
    if(req.url.endsWith("/assignees")){
      if(offline){offline=false;throw new Error("offline");}
      return {data:{items:[{id:15,name:"Available"}]}};
    }
    if(req.url.endsWith("/applications")){
      (body as {data:JobApplicationPage}).data.items[0].assignedRecruiterId=44;
    }
    return body;
  }});
  openPipeline();
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText("Available");
  const select=await screen.findByLabelText(/Recruiter for/);
  screen.getByText("Unavailable recruiter");
  fireEvent.change(select,{target:{value:""}});
  fireEvent.click(screen.getByText("Save assignment"));
  await screen.findByText(/Assignment cleared/);
  expect((select as HTMLSelectElement).value).toBe("");
});
