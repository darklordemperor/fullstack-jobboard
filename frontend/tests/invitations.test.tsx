// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

it("removes actions at expiry and flags the final 48 hours",async()=>{
 vi.useFakeTimers();
 try{
 const now=Date.now();
 const row={member:1,listing:3,title:"QA",name:"Studio",status:"pending",invitedAt:new Date(now-86400000).toISOString(),expiresAt:new Date(now+1000).toISOString()};
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[row]}}});
 openPanel(<Invitations/>);
 await act(async()=>{await vi.advanceTimersByTimeAsync(1);});
 expect(screen.getByText(/Expires soon/)).toBeTruthy();
 expect(screen.getByText("Accept invitation")).toBeTruthy();
 await act(async()=>{await vi.advanceTimersByTimeAsync(1001);});
 expect(screen.queryByText("Accept invitation")).toBeNull();
 }finally{vi.useRealTimers();}
});

it("retains filters across pages and resets to page one",async()=>{
 const get=vi.spyOn(apiClient,"get").mockImplementation(async(_,config)=>{
  const p=config?.params as {page?:string};
  return {data:{data:{items:[],page:Number(p.page??1),lastPage:2,counts:{accepted:21},applied:3}}};
 });
 openPanel(<Invitations employer/>);
 await screen.findByText("1 / 2");
 fireEvent.change(screen.getByLabelText("Invitation status"),{target:{value:"accepted"}});
 fireEvent.click(screen.getByText("Filter invitations"));
 await waitFor(()=>expect(get.mock.lastCall?.[1]?.params).toEqual({status:"accepted"}));
 fireEvent.click(screen.getByText("Next"));
 await screen.findByText("2 / 2");
 expect(window.location.search).toContain("invite_status=accepted");
 fireEvent.click(screen.getByText("Previous"));
 await screen.findByText("1 / 2");
 fireEvent.click(screen.getByText("Clear filters"));
 await waitFor(()=>expect(get.mock.lastCall?.[1]?.params).toEqual({}));
});

it("removes applied filters individually and clears drafts without losing other URL state",async()=>{
 window.history.replaceState(null,"","/?tab=work&invite_page=2&invite_name=Team&invite_status=pending#inbox");
 try {
  const get=vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[]}}});
  render(<Invitations/>);
  fireEvent.click(screen.getByText("Job invitations"));
  await screen.findByText("No invitations");
  fireEvent.click(screen.getByRole("button",{name:"Remove filter Employer: Team"}));
  await waitFor(()=>expect(get.mock.lastCall?.[1]?.params).toEqual({status:"pending"}));
  expect(window.location.search).toBe("?tab=work&invite_status=pending");
  fireEvent.click(screen.getByText("Clear filters"));
  await waitFor(()=>expect(get.mock.lastCall?.[1]?.params).toEqual({}));
  expect(window.location.search+window.location.hash).toBe("?tab=work#inbox");
  expect(screen.queryByLabelText("Active filters")).toBeNull();
  fireEvent.change(screen.getByLabelText("Listing"),{target:{value:"Draft"}});
  fireEvent.click(screen.getByText("Clear filters"));
  expect((screen.getByLabelText("Listing") as HTMLInputElement).value).toBe("");
 }finally{window.history.replaceState(null,"","/");}
});

it("refreshes counts for hidden expirations once and stops when closed",async()=>{
 vi.useFakeTimers();
 window.history.replaceState(null,"","/?invite_status=expired&invite_page=2");
 try{
  const start=Date.now();
  const get=vi.spyOn(apiClient,"get").mockImplementation(async()=>{
   const expired=Date.now()>=start+1000;
   return {data:{data:{items:[],page:expired?1:2,lastPage:expired?1:2,counts:{pending:expired?0:1,expired:expired?1:0},nextRefreshAt:new Date(start+(expired?5000:1000)).toISOString()}}};
  });
  openPanel(<Invitations/>);
  await act(async()=>{await vi.advanceTimersByTimeAsync(10);});
  const initial=get.mock.calls.length;
  await act(async()=>{await vi.advanceTimersByTimeAsync(1000);});
  expect(get).toHaveBeenCalledTimes(initial+1);
  expect(get.mock.lastCall?.[1]?.params).toEqual({status:"expired",page:"2"});
  expect(window.location.search).toBe("?invite_status=expired");
  expect(screen.getByText(/expired 1/i)).toBeTruthy();
  fireEvent.click(screen.getByText("Job invitations"));
  await act(async()=>{await vi.advanceTimersByTimeAsync(6000);});
  expect(get).toHaveBeenCalledTimes(initial+1);
 }finally{vi.useRealTimers();window.history.replaceState(null,"","/");}
});

it("opens the pending inbox from a reminder link",async()=>{
 window.history.replaceState(null,"","/jobseeker/applications?invite_status=pending#invitations");
 try{
  const get=vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[]}}});
  render(<Invitations/>);
  await screen.findByText("No invitations");
  expect(document.querySelector("details")?.open).toBe(true);
  expect(get.mock.lastCall?.[1]?.params).toEqual({status:"pending"});
 }finally{window.history.replaceState(null,"","/");}
});

it("uses the next cursor without persisting it in the URL",async()=>{
 const get=vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[],page:1,lastPage:2,nextCursor:"opaque"}}});
 openPanel(<Invitations/>);
 fireEvent.click(await screen.findByText("Next"));
 await waitFor(()=>expect(get).toHaveBeenLastCalledWith(expect.any(String),{params:expect.objectContaining({cursor:"opaque",page:"2"})}));
 expect(window.location.href).not.toContain("opaque");
});
