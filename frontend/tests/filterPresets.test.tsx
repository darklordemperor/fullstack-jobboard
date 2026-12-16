// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{cleanup(); vi.restoreAllMocks();});
import { FilterPresets } from "@/features/employer/presentation/FilterPresets";
it("stores applied filters without page state and manages saved searches",async()=>{
 const apply=vi.fn();
 const row={id:1,name:"QA",filters:{skill:"PHP"}};
 const result=(items:unknown[])=>({data:{data:{items}}});
 vi.spyOn(apiClient,"get").mockResolvedValue({});
 const send=vi.spyOn(apiClient,"request").mockResolvedValueOnce(result([])).mockResolvedValueOnce(result([row])).mockResolvedValueOnce(result([{...row,name:"New"}])).mockRejectedValueOnce(new Error()).mockResolvedValue(result([]));
 vi.spyOn(window,"prompt").mockReturnValue("New");
 vi.spyOn(window,"confirm").mockReturnValue(true);
 render(<FilterPresets area="pool" filters={{page:"3",skill:"PHP",search:""}} apply={apply}/>);
 fireEvent.click(screen.getByText("Saved filters"));
 await waitFor(()=>expect(send).toHaveBeenCalledOnce());
 fireEvent.change(screen.getByLabelText("Filter name"),{target:{value:"QA"}});
 fireEvent.click(screen.getByText("Save applied filters"));
 fireEvent.click(await screen.findByText("QA"));
 expect(apply).toHaveBeenCalledWith(row.filters);
 expect(send.mock.lastCall?.[0].data).toEqual({name:"QA",filters:row.filters});
 fireEvent.click(screen.getByText("Rename"));
 await screen.findByText("New");
 fireEvent.click(screen.getByText("Delete"));
 await screen.findByRole("alert");
 fireEvent.click(screen.getByText("Delete"));
 await waitFor(()=>expect(screen.queryByText("New")).toBeNull());
});
