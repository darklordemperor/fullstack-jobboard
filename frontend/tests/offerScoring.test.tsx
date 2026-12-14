// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
import {useAuthStore} from "@/features/auth/presentation/store/authStore";
import {OfferScoring,score} from "@/features/applications/presentation/components/OfferScoring";
it("normalizes weights and handles disabled factors",()=>{
 expect(score([0,0],[3,4])).toBe("—");
 expect(score([1,3],[2,4])).toBe("14 / 20 · 70%");
});
it("isolates weights by account and keeps ratings ephemeral",()=>{
 const account=(id:number)=>act(()=>{useAuthStore.setState({user:{...useAuthStore.getState().user!,id}});});
 localStorage.setItem("offer-weights:v1:7","invalid");
 render(<OfferScoring offers={[{id:10,title:"Developer",company:"Studio"}]}/>);
 account(7);
 const label="Salary · Importance";
 fireEvent.change(screen.getByLabelText(label),{target:{value:"5"}});
 fireEvent.change(screen.getByLabelText("Salary · Studio · Developer"),{target:{value:"4"}});
 expect(screen.getByText("20 / 70 · 29%")).toBeTruthy();
 account(8);expect((screen.getByLabelText(label) as HTMLSelectElement).value).toBe("3");
 account(7);expect(screen.getByText("0 / 70 · 0%")).toBeTruthy();
 vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw new Error();});
 fireEvent.change(screen.getByLabelText(label),{target:{value:"1"}});
 expect(screen.getByRole("alert")).toBeTruthy();
 act(()=>{ useAuthStore.setState({user:null}); });
 localStorage.clear();
});
