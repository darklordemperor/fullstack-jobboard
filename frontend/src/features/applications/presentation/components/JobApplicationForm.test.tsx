// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import { careerProfiles, manageJobApplicationDraft, manageSavedResumes } from "@/features/applications/composition/applicationDependencies";
import { emptyCareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import { JobApplicationForm } from "./JobApplicationForm";

const letter = "I have built and maintained recruiting software for distributed teams for six years.";
const draft = { coverLetter: letter, revision: "v2", resume: null, updatedAt: "2026-12-01T08:00:00Z" };

async function reviewAndSubmit() {
  fireEvent.click(await screen.findByRole("button", { name: "Review application" }));
  fireEvent.click(await screen.findByRole("button", { name: "Submit application" }));
}

it.each([401, 403, 409, 419, 422])("keeps a rejected submission available for editing after HTTP %i", async status => {
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue(draft);
  const submit = vi.fn().mockRejectedValue(new JobApplicationRequestError("Application rejected", status));
  render(<JobApplicationForm jobListingId={7} onSubmit={submit} onRefreshScreening={vi.fn()} />);
  await reviewAndSubmit();
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Edit application" }));
  expect(screen.getByDisplayValue(letter)).toBeTruthy();
});

it("refreshes outdated screening questions, preserving the letter through a failed refresh", async () => {
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue(draft);
  const refresh = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  const submit = vi.fn().mockRejectedValue(new JobApplicationRequestError("Expired version", 422, { screeningVersion: ["Expired"] }));
  render(<JobApplicationForm jobListingId={7} onSubmit={submit} onRefreshScreening={refresh} />);
  await reviewAndSubmit();
  fireEvent.click(await screen.findByText("Refresh screening questions"));
  await screen.findByText(/questions could not be refreshed/);
  fireEvent.click(screen.getByText("Refresh screening questions"));
  await screen.findByText(/Screening questions refreshed/);
  expect(screen.getByDisplayValue(letter)).toBeTruthy();
});

it("replaces an invalid upload with a library resume and removes a stale library entry on rejection", async () => {
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue({ ...draft, resume: { originalName: "old.pdf", size: 10 } });
  vi.mocked(manageSavedResumes.list).mockResolvedValue([{ id: 9, originalName: "new.pdf", size: 20, createdAt: draft.updatedAt }]);
  const submit = vi.fn().mockRejectedValue(new JobApplicationRequestError("Resume missing", 422, {
    savedResumeId: ["Missing"], coverLetter: ["Please revise this letter"], resume: ["Choose a file"],
  }));
  render(<JobApplicationForm jobListingId={7} onSubmit={submit} onRefreshScreening={vi.fn()} />);
  const input = await screen.findByLabelText("Resume PDF");
  fireEvent.change(input, { target: { files: [new File(["bad"], "file.txt")] } });
  await screen.findByText("Resume must be a PDF file.");
  fireEvent.change(screen.getByLabelText("Choose a saved resume"), { target: { value: "9" } });
  await reviewAndSubmit();
  await screen.findByRole("alert");
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ savedResumeId: 9 }));
  expect(screen.queryByRole("option", { name: "new.pdf" })).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Cover letter")));
});

it("saves selected career details and the explicit removal of an attached resume", async () => {
  const profile = { skills: ["SQL"], experience: "Five years", portfolioUrl: "https://example.test" };
  vi.mocked(careerProfiles.get).mockResolvedValue(profile);
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue({ ...draft, resume: { originalName: "old.pdf", size: 10 } });
  const save = vi.spyOn(manageJobApplicationDraft, "save").mockResolvedValue({ ...draft, careerProfile: profile });
  render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove resume" }));
  for (const name of ["Share skills", "Share experience", "Share portfolio link"]) fireEvent.click(screen.getByLabelText(name));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await screen.findByText("Draft saved.");
  expect(save).toHaveBeenCalledWith(7, expect.objectContaining({ careerProfile: profile, removeResume: true, expectedRevision: "v2" }));
});

it.each([true, false])("discards a saved draft with server rejection=%s", async rejected => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue(draft);
  const discard = vi.spyOn(manageJobApplicationDraft, "discard").mockResolvedValue(undefined);
  if (rejected) discard.mockRejectedValue(new Error("offline"));
  render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Discard draft" }));
  const dialog = screen.getByRole("dialog") as HTMLDialogElement;
  dialog.open = false;
  dialog.returnValue = "confirm";
  fireEvent(dialog, new Event("close"));
  await screen.findByText(rejected ? /could not be discarded/ : "Draft discarded.");
  expect(discard).toHaveBeenCalledWith(7, "v2");
});

beforeEach(() => {
  vi.spyOn(manageJobApplicationDraft, "get").mockResolvedValue(null);
  vi.spyOn(manageSavedResumes, "list").mockResolvedValue([]);
  vi.spyOn(careerProfiles, "get").mockResolvedValue(emptyCareerProfile);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("requires screening answers and submits the reviewed version with optional blanks normalized", async () => {
  const submit = vi.fn().mockResolvedValue(undefined);
  render(<JobApplicationForm jobListingId={7} screeningVersion="v3" screeningQuestions={[
    { prompt: "Availability", required: true }, { prompt: "Portfolio", required: false },
  ]} onSubmit={submit} onRefreshScreening={vi.fn()} />);
  fireEvent.change(await screen.findByLabelText("Cover letter"), { target: { value: letter } });
  fireEvent.click(screen.getByRole("button", { name: "Review application" }));
  await screen.findByText("Answer all required screening questions before submitting.");
  const answer = screen.getByLabelText(/Availability/);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(answer, { target: { value: "  Immediately  " } });
  fireEvent.click(screen.getByRole("button", { name: "Review application" }));
  fireEvent.click(await screen.findByRole("button", { name: "Submit application" }));
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({
    coverLetter: letter, screeningVersion: "v3", screeningAnswers: ["Immediately", null],
  })));
});

it("recovers from a draft load failure and replaces conflicting local edits only on request", async () => {
  vi.mocked(manageJobApplicationDraft.get).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(null).mockResolvedValue(draft);
  const save = vi.spyOn(manageJobApplicationDraft, "save").mockRejectedValue(
    new JobApplicationRequestError("Conflict", 409, { expectedRevision: ["Changed"] }),
  );
  render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  fireEvent.change(await screen.findByLabelText("Cover letter"), { target: { value: "Local edits" } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  const reload = await screen.findByRole("button", { name: "Load latest draft and replace local edits" });
  expect(save).toHaveBeenCalledWith(7, expect.objectContaining({ expectedRevision: "missing", coverLetter: "Local edits" }));
  expect(screen.getByDisplayValue("Local edits")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Review application" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(reload);
  expect(await screen.findByDisplayValue(letter)).toBeTruthy();
});

it("autosaves the edited letter against the loaded revision", async () => {
  vi.mocked(manageJobApplicationDraft.get).mockResolvedValue({ ...draft, coverLetter: "Earlier letter", revision: "v1" });
  const save = vi.spyOn(manageJobApplicationDraft, "save").mockResolvedValue(draft);
  render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()} />);
  fireEvent.change(await screen.findByDisplayValue("Earlier letter"), { target: { value: letter } });
  await screen.findByText("Draft saved.", {}, { timeout: 4000 });
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(7, expect.objectContaining({ expectedRevision: "v1", coverLetter: letter }));
});

it.each(["upload","draft","library"])("reviews and submits the %s attachment with career details",async mode=>{
 const profile={skills:["SQL"],experience:"Lead",portfolioUrl:"https://example.test"};
 vi.mocked(manageJobApplicationDraft.get).mockResolvedValue({...draft,resume:{originalName:"old.pdf",size:12},careerProfile:profile,screeningVersion:"previous"});
 vi.mocked(manageSavedResumes.list).mockResolvedValue([{id:1,originalName:"ready.pdf",size:10,createdAt:draft.updatedAt,scanStatus:"clean"},{id:2,originalName:"blocked.pdf",size:10,createdAt:draft.updatedAt,scanStatus:"pending"}]);
 const submit=vi.fn().mockResolvedValue(undefined);
 render(<JobApplicationForm jobListingId={7} screeningVersion="new" screeningQuestions={[{prompt:"Languages",required:false}]} onSubmit={submit} onRefreshScreening={vi.fn()}/>);
 const input=await screen.findByLabelText("Resume PDF");
 expect((await screen.findByText(/blocked.pdf/)).closest("option")?.disabled).toBe(true);
 if(mode==="upload"){
   const pdf=Object.assign(new File(["pdf"],"new.pdf"),{arrayBuffer:async()=>new ArrayBuffer(3)});
   fireEvent.change(input,{target:{files:[]}});
   fireEvent.change(input,{target:{files:[pdf]}});
 }
 if(mode==="library"){
   const library=screen.getByLabelText("Choose a saved resume");
   for(const value of ["1","","1"])fireEvent.change(library,{target:{value}});
 }
 await reviewAndSubmit();
 await waitFor(()=>expect(submit).toHaveBeenCalledOnce());
 expect(submit.mock.calls[0][0]).toMatchObject(mode==="draft"?{draftResumeRevision:"v2"}:mode==="library"?{savedResumeId:1}:{resume:{fileName:"new.pdf"}});
});
it.each([new JobApplicationRequestError("Stale questions",422,{screeningVersion:["expired"]}),"offline"])("surfaces failed draft writes with attached PDFs %s",async error=>{
 vi.mocked(careerProfiles.get).mockRejectedValue(new Error());
 vi.mocked(manageSavedResumes.list).mockRejectedValue(new Error());
 const save=vi.spyOn(manageJobApplicationDraft,"save").mockRejectedValue(error);
 render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()}/>);
 const file=Object.assign(new File(["pdf"],"copy.pdf"),{arrayBuffer:async()=>new ArrayBuffer(3)});
 fireEvent.change(await screen.findByLabelText("Resume PDF"),{target:{files:[file]}});
 fireEvent.click(screen.getByText("Save draft"));
 await screen.findByRole("alert");
 expect(save).toHaveBeenCalledWith(7,expect.objectContaining({resume:expect.objectContaining({fileName:"copy.pdf"})}));
});
it.each(["savedResumeId","resume"])("returns a rejected %s to edit mode",async field=>{
 vi.mocked(manageJobApplicationDraft.get).mockResolvedValue(draft);
 const submit=vi.fn().mockRejectedValue(new JobApplicationRequestError("Rejected",422,{[field]:["Invalid attachment"]}));
 render(<JobApplicationForm jobListingId={7} onSubmit={submit} onRefreshScreening={vi.fn()}/>);
 await reviewAndSubmit();
 await screen.findByRole("alert");
 expect(screen.getByDisplayValue(letter)).toBeTruthy();
 if(field==="resume")expect(screen.getByText("Invalid attachment")).toBeTruthy();
});
it("ignores late profile and attachment failures after navigation",async()=>{
 vi.mocked(manageJobApplicationDraft.get).mockRejectedValue(new Error());
 vi.mocked(careerProfiles.get).mockRejectedValue(new Error());
 vi.mocked(manageSavedResumes.list).mockRejectedValue(new Error());
 const view=render(<JobApplicationForm jobListingId={7} onSubmit={vi.fn()} onRefreshScreening={vi.fn()}/>);
 view.unmount();
 await Promise.resolve();
 expect(screen.queryByRole("alert")).toBeNull();
});
