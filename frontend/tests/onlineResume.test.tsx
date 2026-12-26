// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { emptyCareerProfile, careerSelectionKey, hasCareerInformation, sectionNames, withCurrentSections, type CareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import type { OnlineResume } from "@/features/applications/domain/entities/OnlineResume";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import { CareerProfileDetails } from "@/features/applications/presentation/components/CareerProfileDetails";
import { CareerProfileSelection } from "@/features/applications/presentation/components/CareerProfileSelection";
import { newId } from "@/features/applications/presentation/components/resume/EntryForms";
import { squarePhoto } from "@/features/applications/presentation/components/resume/PhotoForm";
import { DesiredJobView } from "@/features/applications/presentation/components/resume/ResumeDetails";
import { ResumeEditor } from "@/features/applications/presentation/components/resume/ResumeEditor";
import { ResumePreview } from "@/features/applications/presentation/components/resume/ResumePreview";
import CareerProfilePage from "@/app/(dashboard)/jobseeker/career-profile/page";
import ResumePreviewPage from "@/app/(dashboard)/jobseeker/career-profile/preview/page";
import type { User } from "@/features/auth/domain/entities/User";
import { apiClient } from "@/infrastructure/http/apiClient";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const user = { id: 7, name: "Mali S.", email: "mali@example.test", role: "jobseeker" } as User;
const nothing: OnlineResume = {
  personal: { nameTh: null, nameEn: null, phone: null, lineId: null, province: null, portfolioUrl: null }, about: { goals: [], text: null },
  work: [], education: [], skills: [], languages: [], tests: [], desiredJob: null, extras: [], photoUrl: null,
};
const id = "11111111-1111-4111-8111-111111111111";
const full: OnlineResume = {
  personal: { nameTh: "มะลิ ศรีสุข", nameEn: "Mali Srisuk", phone: "081-234-5678", lineId: "mali.bakes", province: "Chiang Mai", portfolioUrl: "https://example.com/mali" },
  about: { goals: ["Lead a team", "Open a bakery"], text: "I love sourdough." },
  work: [{ id, position: "Baker", company: "Siam Foods", employmentType: "full_time", field: "Food", province: "Bangkok", start: "2021-03", end: null, duties: "Bread for hotels.", achievements: "Less waste." }],
  education: [{ id, degree: "bachelor", school: "Chiang Mai University", faculty: "Agriculture", major: "Food science", grade: "3.25", graduationYear: 2020, activities: "Baking club" }],
  skills: [{ name: "Sourdough", level: "expert" }, { name: "Cakes", level: null }],
  languages: [{ name: "English", listening: "good", speaking: "fair", reading: "good", writing: "basic" }],
  tests: [{ name: "TOEIC", score: "780" }],
  desiredJob: { category: "Food", locations: ["Phuket"], salaryMinimum: 30000, salaryMaximum: 40000, employmentTypes: ["full_time"], available: "one_month" },
  extras: [{ id, type: "award", name: "Best croissant", organization: "Bakers", role: null, start: "2024-05", end: null, details: "Out of 40." }],
  photoUrl: "/api/v1/jobseeker/online-resume/photo?v=1",
};

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
  vi.spyOn(onlineResumes, "jobFields").mockResolvedValue(["Food", "IT"]);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function openEditor(resume: OnlineResume) {
  vi.spyOn(onlineResumes, "get").mockResolvedValue(resume);
  render(<ResumeEditor user={user} />);
  await screen.findByRole("heading", { name: /About me/ });
}
const open = (button: string) => { fireEvent.click(screen.getByRole("button", { name: button })); return within(screen.getByRole("dialog")); };
/** Labels of required fields end with a star. */
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText((text) => text.replace(/ \*$/, "") === label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));
const saved = async () => { await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull()); expect(screen.getByRole("status").textContent).toBe("Your resume was saved."); };

it("shows a filled resume in the language of the page", async () => {
  vi.spyOn(onlineResumes, "get").mockResolvedValue(full);
  render(<JobSearchLanguageProvider language="th"><ResumeEditor user={user} /></JobSearchLanguageProvider>);
  expect((await screen.findByRole("heading", { name: "มะลิ ศรีสุข" })).tagName).toBe("H2");
  for (const text of ["เชียงใหม่", "ได้นำทีม", "Open a bakery", "มี.ค. 2564 – ปัจจุบัน", "2563 (2020)", "Sourdough · เชี่ยวชาญ", "ภูเก็ต", "แจ้งล่วงหน้า 1 เดือน", "รางวัล · Bakers"]) {
    expect(document.body.textContent).toContain(text);
  }
});

it("loads the resume again after a failure", async () => {
  vi.spyOn(onlineResumes, "get").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(nothing);
  render(<ResumeEditor user={user} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Mali S." });
});

it("adds a job, keeps the window open after a refusal and sends the same ID again", async () => {
  await openEditor(nothing);
  const refusal = new AxiosError("Refused");
  refusal.response = { status: 422, statusText: "", data: { errors: { end: ["The end is too early."] } }, headers: {}, config: { headers: new AxiosHeaders() } };
  const send = vi.spyOn(onlineResumes, "saveEntry").mockRejectedValueOnce(refusal).mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(full);
  const window = open("+ Add work experience");
  expect(window.queryByRole("button", { name: "Delete this entry" })).toBeNull();
  type("Position", " Baker "); type("Company or organization", "Siam Foods");
  type("Start: Month", "03"); type("Start: Year", "2021"); type("End: Month", "02"); type("End: Year", "2021"); type("Duties", "Bread");
  save();
  expect((await screen.findByRole("alert")).textContent).toBe("The end is too early.");
  fireEvent.click(screen.getByLabelText("I still work here"));
  expect(screen.queryByLabelText("End: Month")).toBeNull();
  save();
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your changes could not be saved. Try again."));
  save();
  await saved();
  expect(send.mock.calls[2]).toEqual(["work", send.mock.calls[0][1], { position: "Baker", company: "Siam Foods", employmentType: null, field: null, province: null, start: "2021-03", end: null, duties: "Bread", achievements: null }]);
  expect(send.mock.calls[0][2]).toMatchObject({ end: "2021-02" });
});

it("changes and deletes entries", async () => {
  await openEditor(full);
  const change = vi.spyOn(onlineResumes, "saveEntry").mockResolvedValue(full);
  const remove = vi.spyOn(onlineResumes, "removeEntry").mockResolvedValue(full);
  open("Edit education: Chiang Mai University"); type("Grade average", "3.5"); type("Year of graduation", "2021"); save();
  await saved();
  expect(change).toHaveBeenLastCalledWith("education", id, { degree: "bachelor", school: "Chiang Mai University", faculty: "Agriculture", major: "Food science", grade: "3.5", graduationYear: 2021, activities: "Baking club" });
  for (const [button, list] of [["Edit education: Chiang Mai University", "education"], ["Edit work experience: Baker", "work"], ["Edit: Best croissant", "extras"]]) {
    open(button);
    fireEvent.click(screen.getByRole("button", { name: "Delete this entry" }));
    await saved();
    expect(remove).toHaveBeenLastCalledWith(list, id);
  }
});

it.each([
  ["Add a certificate", "Certificate name", "Given by", "organization", false], ["Add an activity", "Activity, organization or club", "Your role", "role", true],
  ["Add a training course", "Course name", "Given by", "organization", true], ["Add an award", "Award name", "Given by", "organization", false],
])("asks for the type first: %s", async (choice, name, second, field, lasts) => {
  await openEditor(nothing);
  const send = vi.spyOn(onlineResumes, "saveEntry").mockResolvedValue(full);
  open("+ Add an entry");
  fireEvent.click(screen.getByRole("button", { name: new RegExp(choice) }));
  expect(screen.queryByLabelText("End: Month") !== null).toBe(lasts);
  type(name, "First"); type(second, "Second"); save();
  await saved();
  expect(send.mock.calls[0][2]).toMatchObject({ name: "First", [field]: "Second", start: null, end: null });
});

it("saves personal details and leaves empty fields out", async () => {
  await openEditor(full);
  const send = vi.spyOn(onlineResumes, "saveSection").mockResolvedValue(full);
  open("Edit personal details"); type("LINE ID", " "); type("Province where you live", "Phuket"); save();
  await saved();
  expect(send).toHaveBeenCalledWith("personal", { ...full.personal, lineId: null, province: "Phuket" });
});

it("limits career goals to two and accepts the jobseeker's own", async () => {
  await openEditor(full);
  const send = vi.spyOn(onlineResumes, "saveSection").mockResolvedValue(full);
  open("Edit about me");
  expect(screen.getByLabelText<HTMLInputElement>("Have a stable income").disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("Lead a team"));
  type("Your own goal", "Teach baking");
  fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
  type("Introduction", "Hello"); save();
  await saved();
  expect(send).toHaveBeenCalledWith("about", { goals: ["Open a bakery", "Teach baking"], text: "Hello" });
});

it("edits skills, languages and test scores as lists", async () => {
  await openEditor(full);
  const send = vi.spyOn(onlineResumes, "saveSection").mockResolvedValue(full);
  open("Edit skills");
  type("New skill", "cakes"); fireEvent.keyDown(screen.getByLabelText("New skill"), { key: "Enter" });
  expect(screen.getByText("(2/15)")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Remove: Sourdough" })); type("Level: Cakes", "basic");
  type("New skill", "Pastry"); save();
  await saved();
  expect(send).toHaveBeenLastCalledWith("skills", { items: [{ name: "Cakes", level: "basic" }, { name: "Pastry", level: null }] });

  open("Edit languages"); type("English: Speaking", "excellent"); type("New language", "Thai"); fireEvent.keyDown(screen.getByLabelText("New language"), { key: "Enter" }); save();
  await saved();
  expect(send).toHaveBeenLastCalledWith("languages", { items: [{ ...full.languages[0], speaking: "excellent" }, { name: "Thai", listening: "fair", speaking: "fair", reading: "fair", writing: "fair" }] });

  open("Edit test scores"); type("Score: TOEIC", "800"); save();
  await saved();
  expect(send).toHaveBeenLastCalledWith("tests", { items: [{ name: "TOEIC", score: "800" }] });
});

it("chooses places and either an amount or a negotiable salary", async () => {
  await openEditor(full);
  const send = vi.spyOn(onlineResumes, "saveSection").mockResolvedValue(full);
  open("Edit desired job");
  type("Places, up to 5", "Krabi"); fireEvent.click(screen.getByRole("button", { name: "Remove: Phuket" })); type("From", "35000"); type("Up to", "");
  fireEvent.click(screen.getByLabelText("Remote")); save();
  await saved();
  expect(send).toHaveBeenLastCalledWith("desiredJob", { category: "Food", locations: ["Krabi"], salaryMinimum: 35000, salaryMaximum: null, employmentTypes: ["full_time", "remote"], available: "one_month" });
  open("Edit desired job"); fireEvent.click(screen.getByLabelText("Negotiable")); save();
  await saved();
  expect(send.mock.lastCall![1]).toMatchObject({ salaryMinimum: null, salaryMaximum: null });
});

it.each([[{ salaryMinimum: null, salaryMaximum: null }, "Negotiable"], [{ salaryMinimum: 30000, salaryMaximum: null }, "From THB"], [{ salaryMinimum: null, salaryMaximum: 5 }, "Up to THB"], [{ salaryMinimum: undefined, salaryMaximum: undefined }, null]])("writes the salary %o", (salary, text) => {
  render(<DesiredJobView job={{ ...full.desiredJob!, ...salary }} />);
  if (text) expect(document.body.textContent).toContain(text);
  else expect(document.body.textContent).not.toContain("salary");
});

it("replaces and removes the picture", async () => {
  await openEditor(full);
  const drawImage = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValueOnce(new Error("Broken")).mockResolvedValue({ width: 3000, height: 2000, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementationOnce((done) => done(new Blob(["x"]))).mockImplementation((done) => done(null));
  const send = vi.spyOn(onlineResumes, "savePhoto").mockResolvedValue({ ...full, photoUrl: null });
  const remove = vi.spyOn(onlineResumes, "removePhoto").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(nothing);
  open("Change profile picture");
  fireEvent.click(screen.getByRole("button", { name: "Remove the picture" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("could not be saved"));
  const input = screen.getByLabelText("Upload a picture");
  fireEvent.change(input, { target: { files: [] } });
  fireEvent.change(input, { target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] } });
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("could not be read"));
  fireEvent.change(input, { target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] } });
  await waitFor(() => expect(send).toHaveBeenCalledOnce());
  expect(drawImage.mock.calls[0].slice(1)).toEqual([500, 0, 2000, 2000, 0, 0, 640, 640]);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Remove the picture" })).toBeNull());
  await expect(squarePhoto(new Blob([], { type: "image/png" }))).rejects.toThrow("empty");
  expect(remove).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Close window" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("previews the resume in either language and names the PDF after the person", async () => {
  vi.spyOn(onlineResumes, "get").mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(full);
  document.title = "JobBoard";
  let printed = "";
  vi.stubGlobal("print", () => { printed = document.title; });
  render(<ResumePreview user={user} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  const page = await screen.findByRole("article");
  expect(page.textContent).toContain("081-234-5678");
  expect(page.textContent).not.toContain("Desired job");
  fireEvent.click(screen.getByLabelText("Include phone, email and LINE ID"));
  fireEvent.click(screen.getByLabelText("Include desired job and salary"));
  fireEvent.click(screen.getByLabelText("ไทย"));
  const thai = await screen.findByRole("article");
  expect(thai.textContent).toContain("ประสบการณ์ทำงาน");
  expect(thai.textContent).toContain("งานที่ต้องการ");
  expect(thai.textContent).not.toContain("081-234-5678");
  fireEvent.click(screen.getByRole("button", { name: "Save as PDF" }));
  expect(printed).toBe("มะลิ ศรีสุข – เรซูเม่");
  expect(document.title).toBe("JobBoard");
});

it("sends each kind of change to its own address", async () => {
  vi.mocked(onlineResumes.jobFields).mockRestore();
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: { ...full, facets: { categories: ["IT"] } } } });
  const request = vi.spyOn(apiClient, "request").mockResolvedValue({ data: { data: full } });
  await onlineResumes.get();
  expect(await onlineResumes.jobFields()).toEqual(["IT"]);
  await onlineResumes.saveSection("about", full.about);
  await onlineResumes.saveEntry("work", id, full.work[0]);
  await onlineResumes.removeEntry("work", id);
  await onlineResumes.savePhoto(new Blob(["x"]));
  await onlineResumes.removePhoto();
  expect(request.mock.calls.map(([call]) => `${call.method} ${call.url!.replace("/api/v1/jobseeker/online-resume", "")}`)).toEqual(["put /about", `put /work/${id}`, `delete /work/${id}`, "post /photo", "delete /photo"]);
  expect(request.mock.calls.map(([call]) => call.headers?.["Content-Type"])).toEqual([undefined, undefined, undefined, "multipart/form-data", undefined]);
  expect(newId()).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});

it("offers the filled sections on an application and compares selections by their names", () => {
  const { about, work, education, languages, tests, extras, desiredJob, skills } = full;
  const profile: CareerProfile = { skills: ["Sourdough"], experience: "Baker", portfolioUrl: null, resume: { about: { text: about.text! }, work, education, skills, languages, tests, extras, contact: { phone: "081" }, desiredJob: desiredJob! } };
  let selected = emptyCareerProfile;
  const show = () => <CareerProfileSelection profile={profile} selected={selected} onChange={(next) => { selected = next; view.rerender(show()); }} />;
  const view = render(show());
  expect(screen.getAllByRole("checkbox")).toHaveLength(7);
  fireEvent.click(screen.getByLabelText("Share experience"));
  fireEvent.click(screen.getByLabelText("Share phone number and LINE ID"));
  expect(sectionNames(selected)).toEqual(["about", "work", "contact"]);
  expect(selected).toMatchObject({ experience: "Baker", skills: [] });
  const reordered = { ...selected, resume: { contact: { phone: "old" }, work, about: { text: "x" } } };
  expect(careerSelectionKey(reordered)).toBe(careerSelectionKey(selected));
  expect(withCurrentSections(reordered, profile).resume?.contact).toEqual({ phone: "081" });
  expect(withCurrentSections(reordered, emptyCareerProfile)).toBe(reordered);
  fireEvent.click(screen.getByLabelText("Share experience"));
  fireEvent.click(screen.getByLabelText("Share phone number and LINE ID"));
  expect(hasCareerInformation(selected)).toBe(false);
  view.unmount();
  render(<CareerProfileDetails profile={profile} />);
  expect(screen.getByRole("link", { name: "081" }).getAttribute("href")).toBe("tel:081");
  expect(screen.getAllByText(/Sourdough/)).toHaveLength(1);
});

it("puts the resume and the sharing choice on one page, and the preview on its own", () => {
  vi.spyOn(onlineResumes, "get").mockReturnValue(new Promise(() => undefined));
  vi.spyOn(apiClient, "get").mockReturnValue(new Promise(() => undefined));
  render(<><CareerProfilePage /><ResumePreviewPage /></>);
  expect(screen.getAllByText("Loading your resume…").length).toBeGreaterThan(1);
});
