import { apiClient } from "@/infrastructure/http/apiClient";
import type { operations } from "@/infrastructure/http/generated/openapi";

const endpoint = "/api/v1/notifications/push";
type Settings = operations["getPushSettings"]["responses"][200]["content"]["application/json"]["data"];
export type DeviceState = "on" | "off" | "blocked" | "unsupported" | "unavailable";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function subscription(): Promise<PushSubscription | null> {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function save(current: PushSubscription) {
  await apiClient.get("/sanctum/csrf-cookie");
  await apiClient.post(endpoint, { endpoint: current.endpoint });
}

/** Also repeats the subscription, because signing out elsewhere removes it on the server. */
export async function readDeviceNotifications(): Promise<DeviceState> {
  const { data } = await apiClient.get<{ data: Settings }>(endpoint);
  if (!data.data.publicKey) return "unavailable";
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const current = await subscription();
  if (!current) return "off";
  await save(current);
  return "on";
}

export async function turnOnDeviceNotifications(): Promise<DeviceState> {
  // Safari only shows the question when it directly follows the click.
  if (await Notification.requestPermission() !== "granted") return Notification.permission === "denied" ? "blocked" : "off";
  const { data } = await apiClient.get<{ data: Settings }>(endpoint);
  if (!data.data.publicKey) return "unavailable";
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  // A subscription made with an older key cannot be reused.
  await (await pushManager.getSubscription())?.unsubscribe();
  await save(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.data.publicKey }));
  return "on";
}

export async function turnOffDeviceNotifications(): Promise<DeviceState> {
  const current = await subscription();
  if (current) {
    await current.unsubscribe();
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.delete(endpoint, { data: { endpoint: current.endpoint } });
  }
  return "off";
}
