// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { InterviewScheduleForm } from "@/features/interviews/presentation/components/InterviewScheduleForm";
import { InterviewRescheduleRequestForm } from "@/features/interviews/presentation/components/InterviewRescheduleRequestForm";
import { SendJobOfferForm } from "@/features/applications/presentation/components/SendJobOfferForm";
import { JobOfferHistory } from "@/features/applications/presentation/components/JobOfferHistory";
import { ReportJobListingForm } from "@/features/jobs/presentation/components/ReportJobListingForm";
import type { InterviewPage } from "@/features/interviews/domain/entities/Interview";
import { contractResponse } from "./contractResponses";
import { dashboardApi } from "./dashboardTestApi";

afterEach(cleanup);
function submit() { fireEvent.submit(document.querySelector("form")!); }
function fill(label: RegExp, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

for (const failWrites of [false, true]) {
  it.each(["new", "reschedule"])("schedules a %s interview with rejection=" + failWrites, async mode => {
    const requests = dashboardApi({ failWrites });
    const saved = vi.fn();
    const interview = (contractResponse("get", "/employer/interviews", "populated") as { data: InterviewPage }).data.items[0];
    render(<InterviewScheduleForm applicationId={7} interview={mode === "reschedule" ? interview : undefined} onSaved={saved} />);
    fireEvent.change(document.querySelector('input[type="datetime-local"]')!, { target: { value: "2032-10-10T13:00" } });
    fill(/duration/i, "30"); fill(/meeting link/i, "Room A"); fill(/candidate notes/i, "Review portfolio"); submit();
    await screen.findByText(failWrites ? /Change rejected/ : /invitation queued|confirmation is required again/);
    expect(requests.at(-1)?.body).toMatchObject({ location: "Room A", durationMinutes: 30, notes: "Review portfolio" });
    expect(saved).toHaveBeenCalledTimes(failWrites ? 0 : 1);
  });
  it("validates candidate reschedule requests with rejection=" + failWrites, async () => {
    dashboardApi({ failWrites });
    const saved = vi.fn();
    render(<InterviewRescheduleRequestForm interviewId={18} onSaved={saved} onCancel={vi.fn()} />);
    submit();
    await screen.findByText(/Choose a date and time in the future/);
    fireEvent.change(document.querySelector('input[type="datetime-local"]')!, { target: { value: "2032-10-10T13:00" } });
    fill(/reason/i, "Schedule conflict"); submit();
    if (failWrites) await screen.findByText(/Change rejected/);
    else await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  });
  it("validates the offer and sends a future deadline with rejection=" + failWrites, async () => {
    const requests = dashboardApi({ failWrites });
    const sent = vi.fn();
    render(<SendJobOfferForm applicationId={73} onSent={sent} />);
    fireEvent.click(screen.getByText("Create job offer")); submit();
    await screen.findByText(/Enter the offer terms/);
    fill(/Offer terms/, "Annual salary and benefits"); fill(/Response deadline/, "2020-01-01T12:00"); submit();
    await screen.findByText(/deadline in the future/);
    fill(/Response deadline/, "2032-10-10T12:00"); submit();
    if (failWrites) await screen.findByText(/Change rejected/);
    else await waitFor(() => expect(sent).toHaveBeenCalledOnce());
    expect(requests.at(-1)?.body).toMatchObject({ terms: "Annual salary and benefits" });
  });
  it("submits a listing report with rejection=" + failWrites, async () => {
    const requests = dashboardApi({ failWrites });
    render(<ReportJobListingForm listingId={42} />);
    fireEvent.click(screen.getByText("Report this listing"));
    fill(/Report reason/, "misleading"); fill(/Describe the issue/, "This salary range differs from the advertisement."); submit();
    await screen.findByText(failWrites ? /Change rejected/ : /report was submitted/);
    expect(requests.at(-1)?.body).toMatchObject({ category: "misleading" });
  });
}
it("recovers an offer history page and navigates to the next and previous result", async () => {
  let attempts = 0;
  dashboardApi({ respond(req, body) {
    if (++attempts === 1) throw new Error("offline");
    const response = body as { data: { pagination: { currentPage: number; lastPage: number } } };
    Object.assign(response.data.pagination, { currentPage: req.params.page ?? 1, lastPage: 2 });
    return response;
  } });
  render(<JobOfferHistory applicationId={73} />);
  fireEvent.click(screen.getByText("View offer history"));
  fireEvent.click(await screen.findByText("Try again"));
  fireEvent.click(await screen.findByText("Next"));
  await screen.findByText("Page 2 of 2");
  fireEvent.click(screen.getByText("Previous"));
  await screen.findByText("Page 1 of 2");
  fireEvent.click(screen.getByText("Hide offer history"));
  expect(screen.queryByRole("region", { name: "Offer history" })).toBeNull();
});
