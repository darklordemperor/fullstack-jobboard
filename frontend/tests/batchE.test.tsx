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