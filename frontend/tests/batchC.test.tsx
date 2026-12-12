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
