// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
function openPanel(element: React.ReactElement){
  const box=render(element).container.querySelector("details")!;
  box.open=true;
  fireEvent(box,new Event("toggle"));
}
import {Invitations} from "@/features/applications/presentation/components/Invitations";
it.each([["Accept invitation","accepted"],["Decline invitation","declined"],["Cancel invitation","cancelled"]])("handles %s",async(label,status)=>{
 const row={member:1,listing:3,title:"Engineer",name:"A",status:"pending"};
 vi.spyOn(apiClient,"get").mockImplementation(async()=>({data:{data:{items:[row]}}}));
 const save=vi.spyOn(apiClient,"put").mockImplementation(async()=>{row.status=status;return {data:{}};});
 openPanel(<Invitations employer={status==="cancelled"}/>);
 fireEvent.click(await screen.findByText(label));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.stringContaining("/1/3"),{status}));
 if(status==="accepted")expect((await screen.findByText("View job")).getAttribute("href")).toBe("/jobseeker/browse/3");
});
it("recovers from stale access",async()=>{
 vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValue({data:{data:{items:[]}}});
 openPanel(<Invitations/>); fireEvent.click(await screen.findByText("Retry"));expect(await screen.findByText("No invitations")).toBeTruthy();
});
