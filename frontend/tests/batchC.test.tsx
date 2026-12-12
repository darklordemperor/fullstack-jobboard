// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {BookmarkNotes} from "@/features/jobs/presentation/components/BookmarkNotes";
import {apiClient} from "@/infrastructure/http/apiClient";
afterEach(()=>{cleanup();vi.restoreAllMocks()});
it("retains a bookmark draft across filters and failed requests",async()=>{
vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[{id:2,title:"Engineer",note:"old",priority:"low"}]}}});
vi.spyOn(apiClient,"put").mockRejectedValueOnce(new Error("busy")).mockResolvedValue({});
const view=render(<BookmarkNotes/>);const box=view.container.querySelector("details")!;box.open=true;fireEvent(box,new Event("toggle"));
fireEvent.change(await screen.findByLabelText("Engineer"),{target:{value:"draft"}});
const select=screen.getByLabelText(/Filter priority/);
for(const value of ["high","low"])fireEvent.change(select,{target:{value}});
expect(screen.getByDisplayValue("draft")).toBeTruthy();
fireEvent.click(screen.getByText("Save note"));await screen.findByText("Could not update notes");
expect(screen.getByDisplayValue("draft")).toBeTruthy();
fireEvent.click(screen.getByText("Save note"));await waitFor(()=>expect(screen.getByText("Note saved")).toBeTruthy());
});

import {nextDigest} from "@/features/jobs/presentation/components/DigestSchedule";
import {readFileSync} from "node:fs";
const cases=JSON.parse(readFileSync("../backend/tests/Fixtures/digest-schedule.json","utf8")) as [string,string,string|null,string][];
it.each(cases)("previews %s %s after %s",(zone,frequency,last,expected)=>{
expect(nextDigest(zone,"08:00",frequency,last,new Date("2026-12-12T05:00Z"))).toContain(expected);
});

import { CandidateCalendar } from "@/features/jobs/presentation/components/CandidateCalendar";
it("filters links and disables export when no selected events remain",async()=>{
vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[{key:"job-1",href:"/jobseeker/browse/1",title:"Design",kind:"Application deadline",start:"2027-05-05",minutes:0}]}}});
const box=render(<CandidateCalendar/>).container.querySelector("details")!;
box.open=true;fireEvent(box,new Event("toggle"));
expect((await screen.findByRole("link")).getAttribute("href")).toBe("/jobseeker/browse/1");
fireEvent.click(screen.getByRole("checkbox",{name:"Application deadline"}));
expect(screen.queryByRole("link")).toBeNull();
expect((screen.getByText(/Download calendar/) as HTMLButtonElement).disabled).toBe(true);
});

import {exportReport,type Report} from "@/features/employer/presentation/recruitmentReport";
it("exports full filtered counts for the selected period even on page two",()=>{
  const period={from:"2026-02-02",to:"2026-02-02",applications:21,hires:0,interviewed:0,offers:0,accepted:0,hireRate:0,daysToHire:null,interviewRate:null,acceptanceRate:null,sources:[{name:"search",applications:21,active:21,hires:0}],recruiters:[],stages:[{name:"submitted",count:21,oldestDays:1}],items:[],page:2,lastPage:2};
  const report:Report={listings:[],current:period,previous:{...period,from:"2026-02-01",to:"2026-02-01"}};
  const csv=exportReport(report,"current");
  expect(csv).toContain('"Applications","21"');
  expect(csv).toContain('"search","","21"');
  expect(csv).not.toContain("2026-02-01");
});
