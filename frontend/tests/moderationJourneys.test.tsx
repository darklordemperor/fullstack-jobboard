// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Report from "@/app/(dashboard)/admin/listing-reports/[id]/page";
import { ModerationAppealsPanel } from "@/features/admin/presentation/components/ModerationAppealsPanel";
import type { JobListingReportDetail } from "@/features/jobs/infrastructure/http/LaravelJobListingModerationRepository";
import { HiringReport } from "@/features/applications/presentation/components/HiringReport";
import { AdminAuditLogPanel } from "@/features/admin/presentation/components/AdminAuditLogPanel";
import { dashboardApi } from "./dashboardTestApi";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "42" }) }));
afterEach(cleanup);
function fill(label: string | RegExp, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

for (const rejected of [false, true]) {
  it.each(["dismiss", "hide", "restore", "request_changes"])("records %s with server rejection=" + rejected, async action => {
    const requests = dashboardApi({ failWrites: rejected, respond(req, body) {
      if (req.method === "get" && req.url.endsWith("/42")) {
        const detail = (body as { data: JobListingReportDetail }).data;
        detail.report.reviewedAt = null;
        detail.report.moderationHidden = false;
        detail.canRestore = action === "restore";
        if (action !== "request_changes") detail.revision = null;
      }
      return body;
    } });
    render(<Report />);
    const decision = await screen.findByRole("combobox");
    fireEvent.submit(decision.closest("form")!);
    await screen.findByText(/Choose a decision,/);
    fireEvent.change(decision, { target: { value: action } });
    fill("Decision reason", "Checked against the listing policy.");
    if (action === "request_changes" || action === "hide") fill(/Employer feedback/, "Please revise the salary range.");
    fireEvent.submit(decision.closest("form")!);
    await waitFor(() => expect(requests.find(r => r.method === "post")?.body).toMatchObject({ action }));
    if (rejected) await screen.findByText("Change rejected");
    else await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
  it.each([true, false])("processes a moderation appeal as admin=%s with server rejection=" + rejected, async admin => {
    const requests = dashboardApi({ failWrites: rejected, respond(req, body) {
      if (req.method === "get" && req.url.includes("appeals")) return { data: { items: [
        { id: 1, reportId: 3, title: "Listing", action: "hide", statement: admin ? "Please review" : null, outcome: null, feedback: "Update wording", resolution: null },
      ], lastPage: 2 } };
      return body;
    } });
    render(<ModerationAppealsPanel admin={admin} />);
    const label = admin ? "Decision reason" : "Statement for review";
    await screen.findByLabelText(label);
    fireEvent.click(screen.getByText("Next"));
    await waitFor(() => expect(requests.at(-1)?.url).toContain("page=2"));
    fireEvent.click(screen.getByText("Previous"));
    await screen.findByLabelText(label);
    fill(label, "Reviewed the revised listing.");
    if (admin) fireEvent.change(screen.getByRole("combobox"), { target: { value: "reopen" } });
    fireEvent.click(screen.getByText(admin ? "Resolve appeal" : "Submit appeal"));
    await screen.findByText(rejected ? "Change rejected" : admin ? "Decision saved." : "Appeal submitted.");
  });
}
it.each(["hiring", "audit"])("validates the %s date range then requests the corrected dates", async report => {
  const requests = dashboardApi();
  render(report === "hiring" ? <HiringReport /> : <AdminAuditLogPanel fullPage />);
  const button = await screen.findByRole("button", { name: report === "hiring" ? "Apply dates" : "Apply filters" });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  fill(/^From/, "2026-05-15"); fill(/^To/, "2026-04-10");
  fireEvent.submit(button.closest("form")!);
  await screen.findByText(/end date must be on or after/i);
  fill(/^To/, "2026-05-20"); fireEvent.submit(button.closest("form")!);
  await waitFor(() => expect(requests.some(r => r.params.from === "2026-05-15" && r.params.to === "2026-05-20")).toBe(true));
});

it("filters audit entries by actor and action then pages through results",async()=>{
  const requests=dashboardApi({respond(req,body){
    const data=(body as {data:{items:{action:string;id:number;previousValue:string|null}[];pagination:{lastPage:number;currentPage:number}}}).data;
    data.pagination.lastPage=2;data.pagination.currentPage=Number(req.params.page??1);
    data.items=["user_reactivated","user_suspended"].map((action,i)=>({...data.items[0],id:i+1,action,previousValue:null}));
    return body;
  }});
  render(<AdminAuditLogPanel fullPage/>);
  fireEvent.click(await screen.findByText("Next"));
  await screen.findByText(/Page 2 of 2/);
  fireEvent.click(screen.getByText("Previous"));
  await screen.findByText(/Page 1 of 2/);
  fireEvent.change(screen.getByRole("combobox"),{target:{value:"user_suspended"}});
  fireEvent.change(screen.getByRole("spinbutton"),{target:{value:"7"}});
  fireEvent.click(screen.getByText("Apply filters"));
  fireEvent.change(screen.getByPlaceholderText(/Search actor/),{target:{value:" Pat "}});
  await waitFor(()=>expect(JSON.stringify(requests.at(-1)?.params)).toContain("Pat"));
});
it.each([undefined,42])("exports a hiring funnel for listing %s",async listingId=>{
  dashboardApi({respond(_,body){
    const data=(body as {data:Record<string,unknown>}).data;
    if(!listingId)Object.assign(data,{from:null,to:null,averageDaysToHire:null,conversion:{},sources:undefined,campaignFunnel:undefined});
    else Object.assign(data,{sources:["search","untracked","referral"].map(source=>({source,applications:1})),campaignFunnel:[{campaign:"May",opened:3,started:2,submitted:1}]});
    return body;
  }});
  const click=vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
  const original=URL.createObjectURL;
  URL.createObjectURL=vi.fn(()=>"blob:report");
  try{
    render(<HiringReport listingId={listingId}/>);
    fireEvent.click(await screen.findByText("Download CSV"));
    expect(click).toHaveBeenCalledOnce();
  }finally{click.mockRestore();URL.createObjectURL=original;}
});
