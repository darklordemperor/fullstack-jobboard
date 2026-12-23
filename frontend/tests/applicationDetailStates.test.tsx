// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { JobApplicationDetail, JobOffer } from "@/features/applications/domain/entities/JobApplication";
import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { dashboardApi } from "./dashboardTestApi";

afterEach(cleanup);
type NextStep = JobApplicationDetail["nextAction"]["type"];
const pending: JobOffer = { id: "a".repeat(32), terms: "Senior engineer", status: "pending", sentAt: "2026-01-01", expiresAt: "2035-01-01", resolvedAt: null };
function detailApi(step: NextStep, status: JobApplicationDetail["application"]["status"], offer: JobOffer | null, full = false, reject = false) {
  return dashboardApi({ failWrites: reject, respond(req, body) {
    if (req.url === "/api/v1/job-applications/73") {
      const detail = (body as { data: JobApplicationDetail }).data;
      Object.assign(detail.application, { status, offer, hiringTargetReached: full, careerProfile: undefined, screeningResponses: undefined });
      detail.application.resume.available = false;
      detail.nextAction = { type: step, actor: step === "none" ? "none" : "jobseeker", relatedAt: "2030-01-01T12:00:00Z" };
    }
    return body;
  } });
}
const states = [
  ["none", "shortlisted", "Hiring target reached"],
  ["attend_interview", "reviewing", "Attend the confirmed interview"],
  ["review_reschedule", "shortlisted", "Proposed time"],
  ["record_interview_outcome", "shortlisted", "Interview ended"],
  ["decide_next_step", "shortlisted", "Open applicant pipeline"],
  ["none", "hired", "Hiring complete"],
] as const;
it.each(states)("shows the appropriate next step for %s in %s", async (step, status, text) => {
  detailApi(step, status, status === "hired" ? { ...pending, status: "accepted" } : null, step === "none");
  render(<JobApplicationDetailView applicationId={73} viewerRole="employer" />);
  await waitFor(() => expect(document.body.textContent).toContain(text));
  expect(screen.queryByText("Download submitted resume")).toBeNull();
  if (step === "attend_interview") expect(screen.getByRole("link", { name: "Open interview schedule" }).getAttribute("href")).toBe("/employer/interviews");
});

for (const rejected of [false, true]) {
  it.each(["accept","decline"] as const)("lets the candidate %s a pending offer with server rejection=" + rejected, async decision => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    const requests = detailApi("respond_to_offer", "shortlisted", pending, false, rejected);
    render(<JobApplicationDetailView applicationId={73} viewerRole="jobseeker" />);
    const button = decision === "accept" ? "Accept offer" : "Decline offer";
    fireEvent.click(await screen.findByRole("button", { name: button }));
    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    dialog.open = false; dialog.returnValue = "confirm";
    await act(async () => { fireEvent(dialog, new Event("close")); });
    expect(requests.some(r => r.method === "patch" && r.url.endsWith(pending.id))).toBe(true);
    await screen.findByText(rejected ? /Change rejected/ : /You accepted|You declined/);
  });
}

it.each([
  { language: "en", locale: "en-GB", nextStep: "Next step", action: "Review and respond to the offer", accept: "Accept offer", confirm: "Accept job offer?", notice: "You accepted the job offer." },
  { language: "th", locale: "th-TH", nextStep: "ขั้นตอนถัดไป", action: "ตรวจสอบและตอบข้อเสนองาน", accept: "ตอบรับข้อเสนอ", confirm: "ตอบรับข้อเสนองานหรือไม่", notice: "คุณตอบรับข้อเสนองานแล้ว" },
] as const)("renders and responds to an offer in $language", async ({ language, locale, nextStep, action, accept, confirm, notice }) => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  detailApi("respond_to_offer", "shortlisted", pending);
  render(
    <JobSearchLanguageProvider language={language}>
      <JobApplicationDetailView applicationId={73} viewerRole="jobseeker" />
    </JobSearchLanguageProvider>,
  );

  const step = await screen.findByRole("region", { name: nextStep });
  expect(step.textContent).toContain(action);
  expect(step.querySelector("time")?.textContent).toBe(
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date("2030-01-01T12:00:00Z")),
  );
  fireEvent.click(screen.getByRole("button", { name: accept }));
  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: confirm });
  dialog.open = false;
  dialog.returnValue = "confirm";
  await act(async () => { fireEvent(dialog, new Event("close")); });
  expect(await screen.findByText(notice)).toBeTruthy();
});

it("refreshes the detail and announces an expiry in Thai when confirmation is already open", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  let expired = false;
  const message = "This job offer has expired.";
  const requests = dashboardApi({
    failWrites(request) {
      if (request.method === "patch" && request.url.endsWith(pending.id) && expired) return { message, errors: { offer: [message] } };
    },
    respond(request, body) {
      if (request.url === "/api/v1/job-applications/73") {
        const detail = (body as { data: JobApplicationDetail }).data;
        detail.application.status = "shortlisted";
        detail.application.hiringTargetReached = false;
        detail.application.offer = expired ? { ...pending, status: "expired", resolvedAt: pending.expiresAt } : pending;
        detail.nextAction = expired ? { type: "none", actor: "none", relatedAt: null } : { type: "respond_to_offer", actor: "jobseeker", relatedAt: pending.expiresAt };
      }
      return body;
    },
  });
  render(<JobSearchLanguageProvider language="th"><JobApplicationDetailView applicationId={73} viewerRole="jobseeker" /></JobSearchLanguageProvider>);

  fireEvent.click(await screen.findByRole("button", { name: "ตอบรับข้อเสนอ" }));
  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "ตอบรับข้อเสนองานหรือไม่" });
  expired = true;
  dialog.open = false;
  dialog.returnValue = "confirm";
  await act(async () => { fireEvent(dialog, new Event("close")); });

  expect(await screen.findByText("ข้อเสนองานนี้หมดอายุแล้ว")).toBeTruthy();
  expect(await screen.findByText("ข้อเสนองานหมดอายุแล้ว")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /ตอบรับข้อเสนอ|ปฏิเสธข้อเสนอ/ })).toBeNull();
  expect(requests.filter(request => request.url === "/api/v1/job-applications/73")).toHaveLength(2);
});

it("retries a transient failure and rejects invalid application IDs",async()=>{
 let offline=true;
 dashboardApi({respond(req,body){
  if(offline||req.url.endsWith("/0"))throw new Error("offline");
  return body;
 }});
 const view=render(<JobApplicationDetailView viewerRole="employer" applicationId={73}/>);
 await screen.findByText("The application could not be loaded.");
 offline=false;
 fireEvent.click(screen.getByText("Try again"));
 await waitFor(()=>expect(screen.queryByText("Try again")).toBeNull());
 view.rerender(<JobApplicationDetailView viewerRole="employer" applicationId={0}/>);
 expect(await screen.findByText("This application is unavailable.")).toBeTruthy();
 expect(screen.queryByText("Try again")).toBeNull();
});
