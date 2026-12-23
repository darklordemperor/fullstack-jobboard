// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{cleanup(); vi.restoreAllMocks();});
import { FollowUps } from "@/features/employer/presentation/FollowUps";
const row={id:5,application:3,task:"Call",dueAt:"2027-01-01T12:00Z",priority:"high"};
it("creates and completes a private reminder",async()=>{
 let items:typeof row[]=[];
 vi.spyOn(apiClient,"get").mockImplementation(async()=>({data:{data:{items,lastPage:1}}}));
 const post=vi.spyOn(apiClient,"post").mockImplementation(async()=>{items=[row];return {};});
 const patch=vi.spyOn(apiClient,"patch").mockImplementation(async()=>{items=[];return {};});
 render(<FollowUps application={3}/>);
 fireEvent.click(screen.getByText("My private follow-ups"));
 await screen.findByText("No follow-ups");
 fireEvent.change(screen.getByLabelText("Follow-up task"),{target:{value:"Call"}});
 fireEvent.change(screen.getByLabelText("Due in Bangkok"),{target:{value:"2027-01-01T19:00"}});
 fireEvent.change(screen.getByLabelText("Priority"),{target:{value:"high"}});
 fireEvent.click(screen.getByText("Add follow-up"));
 fireEvent.click(await screen.findByText("Mark complete"));
 await screen.findByText("No follow-ups");
 expect(post.mock.lastCall?.[1]).toEqual({task:"Call",application:3,priority:"high",dueAt:"2027-01-01T19:00"});
 expect(patch).toHaveBeenCalledWith(expect.stringMatching(/\/5$/));
});
it("opens from a reminder, retries and pages through completed items",async()=>{
 window.location.hash="follow-ups";
 const get=vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValue({data:{data:{items:[{...row,completedAt:row.dueAt,priority:"low"}],lastPage:2}}});
 try{
 render(<FollowUps/>);
 fireEvent.click(await screen.findByText("Retry"));
 expect((await screen.findByRole("link")).getAttribute("href")).toContain("/3#follow-ups");
 fireEvent.click(screen.getByText("Next"));
 await waitFor(()=>expect((screen.getByText("Previous") as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(screen.getByText("Previous"));
 await waitFor(()=>expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(screen.getByRole("checkbox"));
 await waitFor(()=>expect(get.mock.lastCall?.[1]).toMatchObject({params:{completed:1}}));
 }finally{window.location.hash="";}
});
