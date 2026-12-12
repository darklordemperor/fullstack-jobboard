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