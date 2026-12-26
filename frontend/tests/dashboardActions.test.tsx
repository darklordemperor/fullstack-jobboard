// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { dashboardApi } from "./dashboardTestApi";
import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
import { InterviewFeedbackPanel } from "@/features/interviews/presentation/components/InterviewFeedbackPanel";
import type { components } from "@/infrastructure/http/generated/openapi";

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
  { route: "dashboard/notifications", button: "Save preferences", endpoint: /notifications\/preferences$/, success: /Notification preferences saved/, error: /Notification preferences could not be saved/ },
  { route: "dashboard/notifications", button: "Mark all as read", endpoint: /notifications\/read-all$/, error: /read status could not be updated/ },
  { route: "jobseeker/saved-searches", button: "Turn off digest", endpoint: /saved-searches\/\d+$/, error: /Change rejected/ },
  { route: "jobseeker/saved-searches", button: "Remove", confirm: true, endpoint: /saved-searches\/\d+$/, error: /Change rejected/ },
  { route: detail, button: "Add note", fields: [["New note","Solid experience."]], endpoint: /\/notes$/, error: /Change rejected/ },
  { route: detail, button: "Send message", fields: [["Write a message","Available tomorrow."]], endpoint: /\/messages$/, success: /Message sent/, error: /message could not be sent/ },
  { route: detail, button: "Mark conversation as read", endpoint: /messages\/read$/, error: /could not be marked as read/ },
  { route: "feedback", button: "Save revision", fields: [["Score","4"],["Feedback","Strong communication"]], endpoint: /\/feedback$/, success: /Interview feedback saved/, error: /Feedback could not be saved/ },
  { route: "employer/jobs", button: "Publish", endpoint: /\/publish$/, error: /could not be published/ },
  { route: "employer/jobs", button: "Keep open 30 days", endpoint: /\/keep-open$/, error: /could not be kept open/ },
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
  { route: "jobseeker/applications", button: "Accept offer", confirm: true, endpoint: /\/offers\/[^/]+$/, error: /Change rejected/ },
  { route: "jobseeker/applications", button: "Decline offer", confirm: true, endpoint: /\/offers\/[^/]+$/, error: /Change rejected/ },
];

for (const failWrites of [false, true]) {
  it.each(actions)((failWrites ? "rejects" : "saves") + " $route · $button", async action => {
    const requests = dashboardApi({ failWrites, respond(req, body) {
      if(action.button==="Accept offer"&&req.url.endsWith("/jobseeker/applications"))(body as {data:{items:{hiringTargetReached:boolean}[]}}).data.items[0].hiringTargetReached=false;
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
    const trigger = await screen.findByRole<HTMLButtonElement>("button", { name: action.button });
    await waitFor(() => expect(trigger.disabled).toBe(false));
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

it("keeps the applicant in the same stage and restores both controls after rejected changes", async () => {
  const requests = dashboardApi({
    failWrites: true,
    respond(request, body) {
      if (request.url.endsWith("/42/applications")) {
        const { data } = body as components["schemas"]["JobApplicationCollectionEnvelope"];
        const [application] = data.items;
        application.status = "shortlisted";
        application.applicant.name = "Pending Candidate";
        if (application.offer) application.offer.expiresAt = new Date(Date.now() + 3_600_000).toISOString();
        if (request.params.status && request.params.status !== "shortlisted") data.items = [];
      }
      return body;
    },
  });
  const consoleError = vi.spyOn(console, "error");
  const { default: Page } = await pages["../src/app/(dashboard)/employer/jobs/[id]/applicants/page.tsx"]();
  render(<Page />);

  const stage = await screen.findByRole<HTMLSelectElement>("combobox", { name: "Update Pending Candidate application status" });
  const duplicateKeys = consoleError.mock.calls.filter(([message]) => String(message).includes("same key"));
  consoleError.mockRestore();
  expect(duplicateKeys).toHaveLength(0);
  fireEvent.change(stage, { target: { value: "rejected" } });
  await screen.findByText("The application status could not be updated. Refresh and try again.");
  expect(stage.disabled).toBe(false);
  expect(stage.value).toBe("");
  expect(requests.some(request => request.url.endsWith("/status") && request.method === "patch")).toBe(true);

  const withdraw = screen.getByRole<HTMLButtonElement>("button", { name: "Withdraw offer" });
  fireEvent.click(withdraw);
  const dialog = await screen.findByRole<HTMLDialogElement>("dialog");
  await act(async () => { dialog.close("confirm"); });
  await screen.findByText("Change rejected");
  expect(withdraw.disabled).toBe(false);
  expect(screen.getByRole("heading", { name: "Job offer awaiting response" })).toBeTruthy();

  fireEvent.change(screen.getByRole("combobox", { name: "Filter applications by status" }), { target: { value: "shortlisted" } });
  await waitFor(() => expect(requests.some(request => request.url.endsWith("/42/applications") && request.params.status === "shortlisted")).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: "Pipeline view" }));
  const shortlisted = await screen.findByRole("region", { name: /^Shortlisted$/ });
  expect(await within(shortlisted).findByRole("link", { name: "Pending Candidate" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Table view" }));
  expect(await screen.findByRole("combobox", { name: "Update Pending Candidate application status" })).toBeTruthy();
});

it.each(["reactivate","role"])("confirms the admin %s action",async action=>{
 const requests=dashboardApi({respond(req,body){
  if(req.method==="get"&&req.url.endsWith("/admin/users")){
   const row=(body as {data:{items:Record<string,string>[]}}).data.items[0];
   row.role="admin";row.status=action==="role"?"verified":"suspended";
  }
  return body;
 }});
 const {default:Page}=await pages["../src/app/(dashboard)/admin/dashboard/page.tsx"]();
 render(<Page/>);
 if(action==="role")fireEvent.change(await screen.findByLabelText(/Change role for/),{target:{value:"employer"}});
 else fireEvent.click(await screen.findByText("Reactivate"));
 const dialog=await screen.findByRole("dialog");
 await act(async()=>{(dialog as HTMLDialogElement).close("confirm");});
 await waitFor(()=>expect(requests.some(r=>r.method!=="get"&&/admin\/users\/\d+/.test(r.url))).toBe(true));
});
