// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Analytics from "@/app/(dashboard)/employer/analytics/page";
import { apiClient } from "@/infrastructure/http/apiClient";

afterEach(() => {cleanup();vi.restoreAllMocks();vi.useRealTimers();});
const group = { applications: 4, hires: 1, active: 3 };
const current = { ...group, from: "2026-05-01", to: "2026-05-31", hireRate: 25, daysToHire: null,
  stages: [{name: "submitted", count: 2, oldestDays: 4}], sources: [{...group,name:"Referral"}],
  recruiters: [{...group,name:"Recruiter B"}], items:[{id:12,title:"QA",stage:"submitted",source:"Referral",recruiter:"B"}],
  page:1, lastPage:2 };
const views = {data:{data:{views:0,applications:0,rate:null,items:[],page:1,lastPage:1,countedSince:null}}};
const previous = {...current, stages:[], items:[], recruiters:[], sources:[]};
const click = async (text:string | RegExp) => {await act(async()=>{ fireEvent.click(screen.getByRole("button",{name:text})); });};
const advance = () => act(async()=>{await vi.advanceTimersByTimeAsync(350);});
it("drills into cohorts, pages, switches period, clears filters and exports the displayed report",async()=>{
  vi.useFakeTimers();
  const get = vi.spyOn(apiClient,"get").mockImplementation(async(url,options)=>{
    const p=options?.params as {page?:number;listing?:string};
    if(url.endsWith("views")) return views;
    if(url.endsWith("listings")) return {data:{data:{items:p.page===1?[{id:9,title:"Design"}]:[],more:p.page===1}}};
    return {data:{data:{current:{...current,page:p.page??1},previous,listings:p.listing?[{id:9,title:"Design"}]:[]}}};
  });
  await act(async()=>{render(<Analytics/>);});
  expect(screen.getByText("#12 QA").getAttribute("href")).toBe("/employer/applications/12");
  await click(/^Applications to hires/);
  await click("Referral");
  await click("By recruiter");
  await click("Recruiter B");
  await click("Submitted · 2");
  expect(get.mock.lastCall?.[1]?.params).toMatchObject({source:"Referral",stage:"submitted",recruiter:"Recruiter B"});
  await click(/Remove filter · Source/);
  await click("Next");await click("Previous");await click("Next");
  await click("Previous period");
  expect(screen.getAllByText(/No activity/).length).toBeGreaterThan(0);
  await click("Current period"); await click("By source");await click("Clear filters");
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"Des"}});
  get.mockRejectedValueOnce(new Error("Offline"));
  await advance();await click("Retry");await advance();
  await click("More listings");await advance();
  expect(screen.getByText("No matching listings")).toBeTruthy();
  await click("Previous listings");await advance();
  await act(async()=>{fireEvent.change(screen.getByLabelText("All listings"),{target:{value:"9"}});});
  expect(get.mock.lastCall?.[1]?.params).toMatchObject({listing:"9"});
  await advance();
  await act(async()=>{fireEvent.change(screen.getByLabelText("All listings"),{target:{value:""}});});
  const anchor=vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
  Object.defineProperty(URL,"createObjectURL",{value:()=> "blob:report",configurable:true});
  Object.defineProperty(URL,"revokeObjectURL",{value:vi.fn(),configurable:true});
  await click(/CSV/);await vi.advanceTimersByTimeAsync(1000);
  expect(anchor).toHaveBeenCalledOnce();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:report");
});
it("validates date order and duration, then retries a failed load",async()=>{
  let failed=false;
  vi.spyOn(apiClient,"get").mockImplementation(async(url)=>{
    if(url.endsWith("views")) return views;
    if(!failed){failed=true;throw new Error();}
    return {data:{data:{current,previous,listings:[]}}};
  });
  render(<Analytics/>);
  await screen.findByText("Could not load analytics");
  for(const value of ["2100-01-01","2000-01-01"]){
    fireEvent.change(screen.getByLabelText(/From/),{target:{value}});
    await click("Apply dates"); expect(screen.getByRole("alert").textContent).toContain("366");
  }
  fireEvent.change(screen.getByLabelText(/From/),{target:{value:(screen.getByLabelText(/Until/) as HTMLInputElement).value}});
  await click("Apply dates");
  expect(screen.getByText("#12 QA")).toBeTruthy();
});
