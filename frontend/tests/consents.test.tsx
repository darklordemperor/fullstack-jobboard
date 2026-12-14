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
import { ConsentDashboard } from "@/features/applications/presentation/components/ConsentDashboard";
it("retries, renews and confirms withdrawal",async()=>{
  const items=[{id:4,employer:"Studio",since:"2026-01-01",expires:"2026-04-01",days:21}];
  vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockImplementation(async()=>({data:{data:{items}}}));
  const renew=vi.spyOn(apiClient,"put").mockResolvedValue({});
  const remove=vi.spyOn(apiClient,"delete").mockImplementation(async()=>{items.pop();return {data:{}};});
  vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValue(true);
  openPanel(<ConsentDashboard/>);
  fireEvent.click(await screen.findByText("Retry"));
  fireEvent.click(await screen.findByText("Renew for 90 days"));
  await waitFor(()=>expect(renew).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByText("Withdraw consent"));expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Withdraw consent"));await screen.findByText("No active memberships");
});

it("opens the matching consent from a reminder",async()=>{
 window.history.replaceState(null,"","#consent-4");
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[{id:4,employer:"Studio",since:"2026-01-01",expires:"2026-04-01",days:7}]}}});
 render(<ConsentDashboard/>);
 expect((await screen.findByText("Studio")).closest("article")?.id).toBe("consent-4");
 window.history.replaceState(null,"","/");
});
