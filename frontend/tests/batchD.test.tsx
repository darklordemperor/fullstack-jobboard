// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {BookmarkNotes} from "@/features/jobs/presentation/components/BookmarkNotes";
import {apiClient} from "@/infrastructure/http/apiClient";
afterEach(()=>{cleanup();vi.restoreAllMocks()});
import { CandidateCalendar } from "@/features/jobs/presentation/components/CandidateCalendar";
it("moves across December and remembers the calendar mode",async()=>{
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[]}}});
 const open=()=>{const box=render(<CandidateCalendar/>).container.querySelector("details")!;box.open=true;fireEvent(box,new Event("toggle"));};
 open();fireEvent.click(screen.getByText("Today"));
 const input=screen.getByLabelText("Monthly") as HTMLInputElement;
 fireEvent.change(input,{target:{value:"2026-12"}});
 fireEvent.click(screen.getByText("Next month")); expect(input.value).toBe("2027-01");
 fireEvent.click(screen.getByText("Previous month")); expect(input.value).toBe("2026-12");
 cleanup();open();expect(await screen.findByText("Upcoming")).toBeTruthy();localStorage.clear();
});

import {removeFilter,exportReport} from "@/features/employer/presentation/recruitmentReport";
it("drops one dimension and includes active filters in safe CSV cells",()=>{
 const filters=removeFilter({page:3,listing:"7",source:"=test",stage:"submitted"},"stage");
 expect(filters.page).toBe(1);expect(filters.stage).toBeUndefined();
 const period={from:"2026-02-02",to:"2026-02-02",applications:0,hires:0,interviewed:0,offers:0,accepted:0,hireRate:null,daysToHire:null,interviewRate:null,acceptanceRate:null,sources:[],recruiters:[],stages:[],items:[],page:1,lastPage:1};
 const csv=exportReport({current:period,previous:period,listings:[]},"current",filters);
 expect(csv).toContain('"listing","7"');expect(csv).toContain("'=test");expect(csv).not.toContain('"stage"');
});
