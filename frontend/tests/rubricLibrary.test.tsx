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
