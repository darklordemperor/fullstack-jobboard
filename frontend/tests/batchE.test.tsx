// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {apiClient} from "@/infrastructure/http/apiClient";
afterEach(()=>{cleanup();vi.restoreAllMocks()});
import { CandidateCalendar } from "@/features/jobs/presentation/components/CandidateCalendar";

it("remembers an empty selection, resets all types and handles blocked storage",async()=>{
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[{key:"event",kind:"Interview",title:"Meet",start:"2027-03-01",minutes:0}]}}});
 function open(){
   const box=render(<CandidateCalendar/>).container.querySelector("details")!;
   box.open=true;fireEvent(box,new Event("toggle"));
 }
 open();await screen.findByText(/Meet/);
 screen.getAllByRole("checkbox").forEach(box=>fireEvent.click(box));
 cleanup();open();await screen.findByText("Reset event filters");
 expect(screen.queryByText(/Meet/)).toBeNull();
 expect((screen.getByText(/Download calendar/) as HTMLButtonElement).disabled).toBe(true);
 vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw new Error("blocked")});
 fireEvent.click(screen.getByText("Reset event filters"));expect(screen.getByText(/Meet/)).toBeTruthy();
 localStorage.clear();
});

import {DeferredTimes} from "@/features/notifications/presentation/DeferredTimes";
it("retains failure and success on opposite sides of Bangkok midnight",()=>{
 const view=render(<DeferredTimes item={{outcome:"processed",resume_at:"2026-12-10 16:00:00",failed_at:"2026-12-10 16:59:59",processed_at:"2026-12-10 17:00:01"}}/>);
 const times=Array.from(view.container.querySelectorAll("time"),x=>x.textContent);
 expect(times).toHaveLength(3);expect(times[1]).toMatch(/10 Dec.*23:59:59/);expect(times[2]).toMatch(/11 Dec.*00:00:01/);
});

import {JobApplicationTimeline} from "@/features/applications/presentation/components/JobApplicationTimeline";
import {JobSearchLanguageProvider} from "@/infrastructure/localization/JobSearchLanguageProvider";
it("updates timeline language on page two without triggering pagination",()=>{
 const onPage=vi.fn();
 const view=(language:"en"|"th")=><JobSearchLanguageProvider language={language}><JobApplicationTimeline onPage={onPage} timeline={{items:[{key:"1",type:"interview_scheduled",occurredAt:"2026-12-01T18:30:00Z",relatedAt:null}],pagination:{currentPage:2,lastPage:3,perPage:10,total:23}}}/></JobSearchLanguageProvider>;
 const result=render(view("en"));
 expect(screen.getByText("Page 2 of 3")).toBeTruthy();
 result.rerender(view("th"));
 expect(screen.getByText("หน้า 2 จาก 3")).toBeTruthy();expect(screen.getByText(/01:30/)).toBeTruthy();expect(onPage).not.toHaveBeenCalled();
});

it("requests the selected event and shows a neutral fallback when removed",async()=>{
 const get=vi.spyOn(apiClient,"get").mockRejectedValue(new Error("missing"));
 render(<JobApplicationTimeline candidate applicationId={55} onPage={vi.fn()} timeline={{items:[{key:"sent-34",type:"offer_sent",occurredAt:"2026-01-02T00:00:00Z",relatedAt:null}],pagination:{currentPage:1,lastPage:1,perPage:10,total:1}}}/>);
 fireEvent.click(screen.getByText("Job offer sent"));
 await screen.findByText("This record is unavailable.");
 expect(get).toHaveBeenCalledWith("/api/v1/jobseeker/activity/55",{params:{event:"sent-34"}});
});

import {BookmarkNotes} from "@/features/jobs/presentation/components/BookmarkNotes";
it("merges one bookmark, checks a third revision and leaves other drafts untouched",async()=>{
 let revision=1;
 vi.spyOn(apiClient,"get").mockImplementation(async()=>({data:{data:{items:[
  {id:1,title:"First",priority:"normal",note:"server"+revision,version:"1-"+revision},
  {id:2,title:"Second",priority:"high",note:null,draft:{note:"other draft",priority:"high"},version:"2-1"}
 ]}}}));
 const put=vi.spyOn(apiClient,"put").mockImplementation(async()=>{revision++;throw {response:{status:409}}});
 const box=render(<BookmarkNotes/>).container.querySelector("details")!;
 box.open=true;fireEvent(box,new Event("toggle"));
 fireEvent.change(await screen.findByLabelText("First"),{target:{value:"mine"}});
 fireEvent.click(screen.getAllByText("Save note")[0]);
 fireEvent.click(await screen.findByText("Combine in editor"));
 expect((screen.getByLabelText("First") as HTMLTextAreaElement).value).toBe("mine\nserver2");
 fireEvent.click(screen.getByText("Save my version"));
 await screen.findByText("server3");
 expect(put).toHaveBeenLastCalledWith(expect.any(String),expect.objectContaining({version:"1-2",note:"mine\nserver2"}));
 fireEvent.click(screen.getByText("Keep server version"));
 await screen.findByDisplayValue("server3");
 expect(screen.getByDisplayValue("other draft")).toBeTruthy();
});

import {Rebalance} from "@/features/employer/presentation/Rebalance";
it("schedules a future preview separately from immediate moves and cancels it",async()=>{
 const date="2099-02-02";
 const moves=[{id:2,title:"Lead",from:"A",to:"B",reason:"Over capacity"}];
 const endpoint="/api/v1/employer/workday/reassignments";
 const get=vi.spyOn(apiClient,"get").mockResolvedValueOnce({data:{data:{items:[{member:1,date,risk:true}]}}})
 .mockResolvedValueOnce({data:{data:{items:[{id:4,date,status:"pending",moves}]}}})
 .mockResolvedValue({data:{data:{items:[]}}});
 const post=vi.spyOn(apiClient,"post").mockResolvedValue({data:{data:{moves,totals:[],blocked:[],token:"preview"}}});
 const cancel=vi.spyOn(apiClient,"delete").mockResolvedValue({});
 vi.spyOn(window,"confirm").mockReturnValue(true);
 render(<Rebalance refresh={vi.fn()}/>);
 fireEvent.click(screen.getByText("7 Days"));
 fireEvent.click(await screen.findByText(/Capacity risk/));
 fireEvent.click(await screen.findByText(/Schedule moves ·/));
 await waitFor(()=>expect(post).toHaveBeenCalledWith(endpoint,{date,excluded:[],token:"preview"}));
 fireEvent.click(await screen.findByText("Cancel plan #4"));
 expect(cancel).toHaveBeenCalledWith(endpoint+"/4");
 expect(await screen.findByText("No scheduled moves")).toBeTruthy();
 expect(get).toHaveBeenCalledTimes(3);
});
