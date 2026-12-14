// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { InterviewScorecard } from "@/features/interviews/presentation/components/InterviewScorecard";
import { OnboardingChecklist } from "@/features/applications/presentation/components/OnboardingChecklist";
import { StageDurations } from "@/features/applications/presentation/components/StageDurations";
import { dashboardApi } from "./dashboardTestApi";

afterEach(cleanup);
it("publishes a trimmed rubric and associates a score with the displayed version", async () => {
  const calls = dashboardApi({ respond(req, body) {
    return req.method === "get" ? { data: { version: 3, criteria: ["Communication"], cards: [
      { author: "Reviewer", version: 2, criteria: ["Clarity"], answers: [{ score: 4, reason: "Clear examples" }] },
    ] } } : body;
  } });
  render(<InterviewScorecard interviewId={18} />);
  await screen.findByText(/Clear examples/);
  fireEvent.change(screen.getByLabelText(/Assessment criteria/), { target: { value: "  Communication  \n\nTest design" } });
  fireEvent.click(screen.getByText("Publish rubric version"));
  await screen.findByText("Rubric published.");
  expect(calls.find(r => r.url.endsWith("/rubric"))?.body).toEqual({ criteria: ["Communication","Test design"] });
  fireEvent.change(await screen.findByLabelText(/Rating/), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Rationale"), { target: { value: "Clear explanation" } });
  fireEvent.click(screen.getByText("Save criterion scores"));
  await screen.findByText("Scores saved.");
  expect(calls.find(r => r.method === "post" && r.url.endsWith("scorecard"))?.body).toEqual({ version: 3, answers: [{ score: 4, reason: "Clear explanation" }] });
});

it.each(["employer","jobseeker"] as const)("completes only onboarding tasks assigned to %s", async role => {
  const tasks = [
    { id: 1, title: "Prepare desk", responsible: "employer", completedAt: null },
    { id: 2, title: "Send documents", responsible: "jobseeker", completedAt: null },
    { id: 3, title: "Sign offer", responsible: "jobseeker", completedAt: "2026-10-01" },
  ];
  const calls = dashboardApi({ respond(req, body) { return req.method === "get" ? { data: tasks } : body; } });
  render(<OnboardingChecklist applicationId={73} role={role} />);
  await screen.findByText("1 of 3 complete");
  const buttons = screen.getAllByText("Mark complete");
  expect(buttons).toHaveLength(1); fireEvent.click(buttons[0]);
  await screen.findByText("Task completed.");
  expect(calls.find(r => r.method === "post")?.url).toMatch(role === "employer" ? /onboarding\/1$/ : /onboarding\/2$/);
});
it("orders waiting stages and paginates applicants within the selected stage", async () => {
  const calls = dashboardApi({ respond() { return { data: { stages: [
    { stage: "submitted", medianHours: null, waitingMedianHours: null, completed: 0, waiting: 2 },
    { stage: "reviewing", averageHours:7,compliance:80,overdue:1,medianHours: 6, waitingMedianHours: 12, completed: 1, waiting: 4 },
  ], applications: [{ id: 1, title: "Engineer", name: "Jane" }], lastPage: 2 } }; } });
  render(<StageDurations query="listing=42" />);
  const buttons = await screen.findAllByRole("button", { name: /waiting/ });
  expect(screen.getByText(/80%/)).toBeTruthy();
  expect(buttons[0].textContent).toBe("4 waiting");
  fireEvent.click(buttons[0]);
  await screen.findByText("Waiting in reviewing");
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
  await waitFor(() => expect(calls.at(-1)?.url).toContain("page=2"));
  fireEvent.click(await screen.findByRole("button", { name: "Previous" }));
  await waitFor(() => expect(calls.at(-1)?.url).toContain("page=1"));
});

it("reuses an earlier rubric without copying reviewer scores",async()=>{
  dashboardApi({respond:()=>({data:{version:3,criteria:["Current"],average:4.5,templates:[{id:1,title:"Design",criteria:["UX","Research"]}],
    cards:[{version:3,author:"A",criteria:["Current"],answers:[{score:5,reason:"Good"}],revisions:[{at:"2026-01-01",answers:[{score:2,reason:"Original feedback"}]}]}]}})});
  render(<InterviewScorecard interviewId={18}/>);
  await screen.findByText(/4.5\/5/);
  fireEvent.change(screen.getByLabelText("Reuse criteria"),{target:{value:"1"}});
  expect((screen.getByLabelText(/Assessment criteria/) as HTMLTextAreaElement).value).toBe("UX\nResearch");
  expect(screen.getByText(/Original feedback/)).toBeTruthy();
  expect(screen.getByText(/2\/5 → 5\/5/).textContent).toContain("(+3)");
  expect(screen.getByText("Current feedback · Good")).toBeTruthy();
});
