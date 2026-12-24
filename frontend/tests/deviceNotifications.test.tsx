// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DeviceNotifications } from "@/features/notifications/presentation/components/DeviceNotifications";
import { turnOffDeviceNotifications } from "@/features/notifications/infrastructure/browser/deviceNotifications";
import { apiClient } from "@/infrastructure/http/apiClient";

const url = "/api/v1/notifications/push";
let current: { endpoint: string; unsubscribe: () => Promise<boolean> } | null;
let permission: NotificationPermission;
const subscribe = vi.fn();

beforeEach(() => {
  current = null;
  permission = "default";
  const device = { endpoint: "https://web.push.apple.com/device", unsubscribe: async () => { current = null; return true; } };
  subscribe.mockReset().mockImplementation(async () => (current = device));
  const registration = { pushManager: { getSubscription: async () => current, subscribe } };
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { get permission() { return permission; }, requestPermission: vi.fn(async () => (permission = "granted")) });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => registration, register: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

function api(publicKey: string | null = "server-key") {
  vi.spyOn(apiClient, "get").mockImplementation(async (path) => ({ data: path === url ? { data: { publicKey } } : null }));
  return { post: vi.spyOn(apiClient, "post").mockResolvedValue({}), remove: vi.spyOn(apiClient, "delete").mockResolvedValue({}) };
}

it("turns notifications on and off for this device", async () => {
  const { post, remove } = api();
  render(<DeviceNotifications />);
  fireEvent.click(await screen.findByRole("button", { name: "Turn on for this device" }));
  fireEvent.click(await screen.findByRole("button", { name: "Turn off for this device" }));
  await screen.findByRole("button", { name: "Turn on for this device" });

  expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: "server-key" });
  expect(post).toHaveBeenCalledWith(url, { endpoint: "https://web.push.apple.com/device" });
  expect(remove).toHaveBeenCalledWith(url, { data: { endpoint: "https://web.push.apple.com/device" } });
});

it("repeats an existing subscription, because the server may have forgotten it", async () => {
  const { post } = api();
  await subscribe();
  render(<DeviceNotifications />);
  await screen.findByRole("button", { name: "Turn off for this device" });
  expect(post).toHaveBeenCalledOnce();
});

it("explains why it cannot be turned on", async () => {
  api();
  permission = "denied";
  render(<DeviceNotifications />);
  await screen.findByText(/Notifications are blocked for this site/);
  cleanup();
  Reflect.deleteProperty(window, "PushManager");
  render(<DeviceNotifications />);
  await screen.findByText(/add this site to your Home Screen/);
  expect(screen.queryByRole("button")).toBeNull();
});

it("stays hidden when the server has no key, and reports a failed change", async () => {
  api(null);
  const { container } = render(<DeviceNotifications />);
  await vi.waitFor(() => expect(apiClient.get).toHaveBeenCalled());
  expect(container.innerHTML).toBe("");
  cleanup();
  api().post.mockRejectedValue(new Error("offline"));
  render(<DeviceNotifications />);
  fireEvent.click(await screen.findByRole("button", { name: "Turn on for this device" }));
  expect((await screen.findByRole("alert")).textContent).toContain("could not be changed");
});

it("does nothing on sign-out when this device has no subscription", async () => {
  const { remove } = api();
  await expect(turnOffDeviceNotifications()).resolves.toBe("off");
  expect(remove).not.toHaveBeenCalled();
});
