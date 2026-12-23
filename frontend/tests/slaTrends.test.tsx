// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
import { SlaAnalytics } from "@/features/employer/presentation/SlaAnalytics";
it("compares filtered stages, exports visible results and recovers from failure",async()=>{
  const get=vi.spyOn(apiClient,"get").mockRejectedValueOnce(new Error()).mockResolvedValueOnce({data:{data:{rows:[]}}}).mockResolvedValue({data:{data:{rows:[{period:"2026-01",stage:"submitted",recruiter:"=evil",recruiterId:1,entryRecorded:true,entryRecruiter:"Mae",entryRecruiterId:2,delayed:1,compliance:0},{period:"2026-02",stage:"reviewing",compliance:null}]}}});
  render(<SlaAnalytics listings={[{id:2,name:"Engineer"}]} recruiters={[]}/>);
  fireEvent.click(screen.getByText("SLA trends"));
  const run=()=>fireEvent.click(screen.getByText("Compare stages"));
  run(); await screen.findByRole("alert");
  run(); await screen.findByText("No completed stages.");
  fireEvent.change(screen.getByLabelText("All listings"),{target:{value:"2"}});
  run(); await screen.findByText("2026-01");
  fireEvent.click(screen.getByText("Most delays first")); expect(document.querySelector("tbody")?.textContent).toContain("2026-01"); expect(get).toHaveBeenLastCalledWith(expect.any(String),{params:{period:"week",listing:"2"}});
  expect(screen.getByText("Missing history")).toBeTruthy(); expect(screen.getByText("Mae #2")).toBeTruthy();
  vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
  vi.stubGlobal("URL", {createObjectURL:()=> "blob:test",revokeObjectURL:vi.fn()});
  try { fireEvent.click(screen.getByText("Export CSV")); expect(URL.revokeObjectURL).toHaveBeenCalled(); } finally {vi.unstubAllGlobals();}
});
