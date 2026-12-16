// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NotificationCenterDropdown } from "@/features/notifications/presentation/components/NotificationCenterDropdown";
import { useNotificationsStore } from "@/features/notifications/presentation/store/notificationsStore";
import { DashboardSessionHeader, DashboardSessionHeaderView } from "@/features/auth/presentation/components/DashboardSessionHeader";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { dashboardApi } from "./dashboardTestApi";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/employer/jobs", useRouter: () => router }));
afterEach(() => {
  cleanup(); useNotificationsStore.getState().resetNotifications(); useAuthStore.setState(useAuthStore.getInitialState()); vi.clearAllMocks();
});
function open() { fireEvent.click(screen.getByRole("button", { name: /^Notifications/ })); }

it.each(["one", "all"] as const)("updates and restores unread counts when marking %s read fails then succeeds", async mode => {
  let reject = true;
  dashboardApi({ respond(req, body) {
    if (req.method !== "get" && reject) throw new Error("offline");
    if (req.url === "/api/v1/notifications") {
      const collection = (body as { data: { items: { readAt: string | null; url: string }[] } }).data;
      collection.items[0].readAt = null;
      collection.items[0].url = "/employer/jobs";
    }
    return body;
  } });
  render(<NotificationCenterDropdown sharedWorkspace />);
  await screen.findByRole("button", { name: /1 unread/ });
  open(); await screen.findByRole("link", { name: /View in my workspace/ });
  const text = mode === "one" ? "Mark read" : "Mark all as read";
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text })); });
  expect(useNotificationsStore.getState().unreadCount).toBe(1);
  reject = false;
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text })); });
  expect(useNotificationsStore.getState().unreadCount).toBe(0);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("retries a failed inbox and closes an empty inbox on outside click", async () => {
  let offline = true;
  dashboardApi({ mode: "empty", respond(_, body) { if (offline) throw new Error("offline"); return body; } });
  render(<NotificationCenterDropdown />); open();
  await screen.findByText(/Notifications could not be loaded/);
  offline = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No notifications yet.");
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("opens account settings from the session header and signs out to the login page", async () => {
  dashboardApi();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  useAuthStore.setState({ status: "authenticated", user: {
    id: 7, name: "Owner", email: "owner@example.test", emailVerified: true, role: "employer", createdAt: "2026-10-01",
  } });
  render(<DashboardSessionHeader />);
  fireEvent.click(screen.getByRole("button", { name: /Account settings/i }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
});

it.each([true,false])("opens a notification link with unread=%s and a large badge",async unread=>{
  const requests=dashboardApi({respond(req,body){
    if(req.url==="/api/v1/notifications"){
      const data=(body as {data:{items:{url:string|null;readAt:string|null;id:string}[];unreadCount:number}}).data;
      data.unreadCount=15;
      const row=data.items[0];
      data.items=[{...row,url:"#detail",readAt:unread?null:"2026-01-01"},{...row,id:"extra",url:null}];
    }
    return body;
  }});
  render(<NotificationCenterDropdown/>);
  await screen.findByText("9+"); open();
  const link=await screen.findByRole("link",{name:/View details/});
  fireEvent.keyDown(document,{key:"Tab"}); fireEvent.mouseDown(link);
  await act(async()=>{fireEvent.click(link);});
  await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
  expect(requests.some(r=>r.method!=="get")).toBe(unread);
});

it.each([true,false])("shows only the shared workspace permissions for application access %s",manageApplications=>{
 dashboardApi();
 const {container}=render(<DashboardSessionHeaderView user={null} pathname="/employer/jobs" isLoading={false} isLoggingOut={false} onSignOut={vi.fn()} workspace={{ownerId:2,ownerName:"Shared team",manageListings:!manageApplications,manageApplications}}/>);
 expect(Boolean(container.querySelector('a[href="/employer/interviews"]'))).toBe(manageApplications);
 expect(Boolean(container.querySelector('a[href="/employer/moderation-appeals"]'))).toBe(!manageApplications);
});
