// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
import {PreferenceSync} from "@/features/applications/presentation/components/PreferenceSync";
it("requires reload after a concurrent write and retains local data on error",async()=>{
 const apply=vi.fn();
 vi.spyOn(apiClient,"get").mockResolvedValue({data:{data:{version:3,weights:[1,2,3,4]}}});
 const put=vi.spyOn(apiClient,"put").mockRejectedValueOnce({isAxiosError:true,response:{status:409}}).mockResolvedValueOnce({data:{data:{version:4}}}).mockRejectedValue(new Error());
 render(<PreferenceSync field="weights" value={[1,1,1,1]} apply={apply}/>);
 fireEvent.click(screen.getByText("Save to account"));
 await screen.findByText(/Settings changed/);
 expect(apply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText("Load account settings"));
 await waitFor(()=>expect(apply).toHaveBeenCalledWith([1,2,3,4]));
 fireEvent.click(screen.getByText("Save to account"));
 await screen.findByText("Saved");
 expect(put.mock.lastCall?.[1]).toEqual({version:3,weights:[1,1,1,1]});
 fireEvent.click(screen.getByText("Save to account"));
 expect(await screen.findByText(/Sync unavailable/)).toBeTruthy();
});
