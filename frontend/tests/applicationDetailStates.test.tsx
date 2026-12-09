// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { JobApplicationDetail, JobOffer } from "@/features/applications/domain/entities/JobApplication";
import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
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
