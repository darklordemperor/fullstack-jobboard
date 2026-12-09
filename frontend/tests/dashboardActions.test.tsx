// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { dashboardApi } from "./dashboardTestApi";
import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
import { InterviewFeedbackPanel } from "@/features/interviews/presentation/components/InterviewFeedbackPanel";

const pages = import.meta.glob<{ default: ComponentType }>("../src/app/**/page.tsx");
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "42" }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.sessionStorage.clear(); });

type Action = {
  route: string; button: string; endpoint: RegExp; error: RegExp; success?: RegExp;
  fields?: [string, string][]; confirm?: boolean;
};
const team = "employer/team";
const detail = "application-detail";
const actions: Action[] = [
  { route: team, button: "Invite recruiter", fields: [["Recruiter email","recruit@example.test"]], endpoint: /team\/invitations$/, success: /Invitation created/, error: /Change rejected/ },
  { route: team, button: "Resend invitation", endpoint: /invitations\/\d+\/resend$/, success: /New invitation email queued/, error: /Change rejected/ },
  { route: team, button: "Accept invitation", endpoint: /invitations\/\d+\/accept$/, success: /Invitation accepted/, error: /Change rejected/ },
  { route: team, button: "Save permissions", endpoint: /team\/members\/\d+$/, success: /Permissions updated/, error: /Change rejected/ },
  { route: team, button: "Revoke access", confirm: true, endpoint: /team\/members\/\d+$/, success: /Recruiter access revoked/, error: /Change rejected/ },
  { route: "jobseeker/career-profile", button: "Save career profile", fields: [["Experience summary","API testing"]], endpoint: /career-profile$/, success: /Career profile saved/, error: /Change rejected|Email unavailable/ },
  { route: "employer/company-profile", button: "Save and publish", fields: [["Company name","Test Company"],["About the company","We build hiring software."]], endpoint: /company-profile$/, success: /Company profile published/, error: /Change rejected/ },
  { route: "dashboard/notifications", button: "Save preferences", endpoint: /notifications\/preferences$/, success: /Email preferences saved/, error: /Email preferences could not be saved/ },
  { route: "dashboard/notifications", button: "Mark all as read", endpoint: /notifications\/read-all$/, error: /read status could not be updated/ },
  { route: "jobseeker/saved-searches", button: "Turn off digest", endpoint: /saved-searches\/\d+$/, error: /Change rejected/ },
  { route: "jobseeker/saved-searches", button: "Remove", confirm: true, endpoint: /saved-searches\/\d+$/, error: /Change rejected/ },
  { route: detail, button: "Add note", fields: [["New note","Solid experience."]], endpoint: /\/notes$/, error: /Change rejected/ },
  { route: detail, button: "Send message", fields: [["Write a message","Available tomorrow."]], endpoint: /\/messages$/, success: /Message sent/, error: /message could not be sent/ },
  { route: detail, button: "Mark conversation as read", endpoint: /messages\/read$/, error: /could not be marked as read/ },
  { route: "feedback", button: "Save revision", fields: [["Score","4"],["Feedback","Strong communication"]], endpoint: /\/feedback$/, success: /Interview feedback saved/, error: /Feedback could not be saved/ },
  { route: "employer/jobs", button: "Publish", endpoint: /\/publish$/, error: /could not be published/ },
  { route: "employer/jobs", button: "Close", confirm: true, endpoint: /\/close$/, error: /could not be closed/ },
  { route: "admin/dashboard", button: "Suspend", confirm: true, endpoint: /admin\/users\/\d+$/, error: /Change rejected/ },
  { route: "admin/operations", button: "Retry failed digests", confirm: true, endpoint: /digest-runs\/\d+\/retry$/, success: /requested. Track its progress/, error: /Change rejected/ },
  { route: "jobseeker/resumes", button: "Remove", confirm: true, endpoint: /resumes\/\d+$/, success: /Resume removed from your library/, error: /Change rejected/ },
  { route: "employer/interviews", button: "Cancel", confirm: true, endpoint: /\/cancel$/, error: /Change rejected/ },
  { route: "employer/interviews", button: "Mark completed", confirm: true, endpoint: /\/complete$/, error: /Change rejected/ },
  { route: "employer/interviews", button: "Mark no-show", confirm: true, endpoint: /\/no-show$/, error: /Change rejected/ },
  { route: "jobseeker/interviews", button: "Confirm attendance", endpoint: /\/confirm$/, error: /Change rejected/ },
  { route: "jobseeker/interviews", button: "Decline interview", confirm: true, endpoint: /\/decline$/, error: /Change rejected/ },
  { route: "employer/interviews", button: "Accept proposed time", endpoint: /reschedule-requests\/[^/]+$/, error: /Change rejected/ },
  { route: "employer/interviews", button: "Decline request", endpoint: /reschedule-requests\/[^/]+$/, error: /Change rejected/ },
  { route: "employer/jobs/[id]/applicants", button: "Withdraw offer", confirm: true, endpoint: /offers\/[^/]+\/revoke$/, error: /Change rejected/ },
  { route: "jobseeker/applications", button: "Withdraw application", confirm: true, endpoint: /\/withdraw$/, error: /Change rejected/ },
  { route: "jobseeker/applications", button: "Decline offer", confirm: true, endpoint: /\/offers\/[^/]+$/, error: /Change rejected/ },
];

for (const failWrites of [false, true]) {
  it.each(actions)((failWrites ? "rejects" : "saves") + " $route · $button", async action => {
    const requests = dashboardApi({ failWrites, respond(req, body) {
      if (req.method === "get" && req.url.endsWith("/interviews")) {
        const record = (body as { data: { items: { status: string; rescheduleProposal: { id: string } | null }[] } }).data.items[0];
        if (action.button.startsWith("Mark ")) record.status = "confirmed";
        if (action.button === "Confirm attendance") record.rescheduleProposal = null;
        else if (record.rescheduleProposal) record.rescheduleProposal.id = "a".repeat(32);
      }
      return body;
    } });
    window.history.replaceState(null, "", "/" + action.route);
    if (action.route === detail) render(<JobApplicationDetailView viewerRole="employer" applicationId={42} />);
    else if (action.route === "feedback") {
      render(<InterviewFeedbackPanel interviewId={18} />);
      fireEvent.click(screen.getByText("Private interview feedback"));
    } else {
      const { default: Page } = await pages["../src/app/(dashboard)/" + action.route + "/page.tsx"]();
      render(<Page />);
    }
    for (const [label, value] of action.fields ?? []) {
      fireEvent.change(await screen.findByLabelText(new RegExp(label)), { target: { value } });
    }
    const trigger = await screen.findByRole("button", { name: action.button });
    await act(async () => { fireEvent.click(trigger); });
    if (action.confirm) {
      const dialog = await screen.findByRole("dialog");
      await act(async () => { (dialog as HTMLDialogElement).close("confirm"); });
    }
    await waitFor(() => expect(requests.some(r => r.method !== "get" && action.endpoint.test(r.url))).toBe(true));
    const outcome = failWrites ? action.error : action.success;
    if (outcome) await waitFor(() => expect(document.body.textContent).toMatch(outcome));
    else expect(screen.queryAllByRole("alert").map(node => node.textContent).filter(Boolean)).toEqual([]);
  });
}
