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
import {RubricLibrary} from "@/features/interviews/presentation/components/RubricLibrary";
it("copies a prior version and duplicates independently",async()=>{
 const apply=vi.fn();
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[{id:1,name:"Team",versions:[["Old"],["New"]]}],page:1,lastPage:1}}});
 const post=vi.spyOn(apiClient,"post").mockResolvedValue({});
 openPanel(<RubricLibrary apply={apply}/>);
 fireEvent.click(await screen.findByText("Team"));
 fireEvent.click(screen.getByText("v1"));
 fireEvent.click(screen.getByText("Copy into position rubric"));
 expect(apply).toHaveBeenCalledWith("Old");
 fireEvent.click(screen.getByText("Duplicate"));
 fireEvent.change(screen.getByLabelText("Template name"),{target:{value:"Copy"}});
 fireEvent.click(screen.getByText("Save as new template"));
 await waitFor(()=>expect(post.mock.lastCall?.[1]).toMatchObject({name:"Copy",criteria:["Old"],version:0}));
});

it("previews archived versions and restores the original without publishing edits",async()=>{
 const template={id:7,name:"Archived team",versions:[["Old"],["New"]]};
 let archived=true;
 vi.spyOn(apiClient,"get").mockImplementation(async(_,config)=>({
   data:{data:{items:Number(archived)===(config?.params as {archived?:number}|undefined)?.archived?[template]:[],page:1,lastPage:1}}
 }));
 const post=vi.spyOn(apiClient,"post").mockImplementation(async()=>{archived=false; return {};});
 render(<RubricLibrary apply={vi.fn()}/>);
 fireEvent.click(screen.getByText("Scorecard library"));
 const toggle=screen.getByLabelText("Archived templates");
 await waitFor(()=>expect(toggle.closest("fieldset")?.disabled).toBe(false));
 fireEvent.click(toggle);
 fireEvent.click(await screen.findByText(template.name));
 expect(screen.getByText("v1 · Old")).toBeTruthy();
 expect(screen.queryByText("Save as new template")).toBeNull();
 fireEvent.click(screen.getByText("Restore template"));
 await screen.findByText("No archived templates found");
 expect(post).toHaveBeenCalledWith("/api/v1/employer/interviews/rubric-library/7/restore",{version:2});
 fireEvent.click(toggle);
 fireEvent.click(await screen.findByText(template.name));
 expect(screen.getByDisplayValue("New")).toBeTruthy();
});

it("compares changes and restores an immutable copy after confirmation",async()=>{
 const row={id:1,name:"Dev",versions:[["A","B"],["B","C"],["B","C","D"]]};
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{items:[row],page:1,lastPage:1}}});
 const post=vi.spyOn(apiClient,"post").mockResolvedValue({});
 vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValue(true);
 render(<RubricLibrary apply={vi.fn()}/>);
 fireEvent.click(screen.getByText("Scorecard library"));
 fireEvent.click(await screen.findByText("Dev"));
 fireEvent.click(screen.getByText("Compare template versions"));
 fireEvent.change(screen.getByLabelText("Earlier version"),{target:{value:"0"}});
 fireEvent.change(screen.getByLabelText("Comparison version"),{target:{value:"1"}});
 expect(screen.getByText(/· Removed/)).toBeTruthy();
 expect(screen.getByText(/· Added/)).toBeTruthy();
 expect(screen.getAllByText(/· Moved/)).toHaveLength(2);
 const restore=screen.getByText(/Restore as new version/);
 fireEvent.click(restore);expect(post).not.toHaveBeenCalled();
 fireEvent.click(restore);
 await waitFor(()=>expect(post).toHaveBeenCalledWith(expect.any(String),{name:"Dev",version:3,archive:false,criteria:["A","B"]}));
});
