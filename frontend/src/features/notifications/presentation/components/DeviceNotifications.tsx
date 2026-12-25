"use client";

import { useEffect, useState } from "react";
import {
  readDeviceNotifications,
  turnOffDeviceNotifications,
  turnOnDeviceNotifications,
  type DeviceState,
} from "@/features/notifications/infrastructure/browser/deviceNotifications";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const explanations: Record<DeviceState, string> = {
  on: "New in-app notifications also appear on this device, even when the site is closed.",
  off: "Show new in-app notifications on this device, even when the site is closed.",
  blocked: "Notifications are blocked for this site. Allow them in your browser settings, then reload this page.",
  unsupported: "This browser cannot show notifications. On an iPhone or iPad, add this site to your Home Screen and open it from there.",
  unavailable: "",
};

export function DeviceNotifications() {
  const t = useJobBoardText();
  const [state, setState] = useState<DeviceState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    readDeviceNotifications().then((next) => { if (current) setState(next); }).catch(() => undefined);
    return () => { current = false; };
  }, []);

  async function change() {
    setBusy(true);
    setFailed(false);
    try {
      setState(await (state === "on" ? turnOffDeviceNotifications() : turnOnDeviceNotifications()));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (state === null || state === "unavailable") return null;
  return (
    <section aria-labelledby="device-notifications" className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="device-notifications" className="font-bold">{t("Notifications on this device")}</h2>
      <p className="text-sm">{t(explanations[state])}</p>
      {(state === "on" || state === "off") && (
        <button type="button" disabled={busy} onClick={() => void change()} className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:opacity-60">
          {t(state === "on" ? "Turn off for this device" : "Turn on for this device")}
        </button>
      )}
      {failed && <p role="alert" className="text-sm text-rose-700">{t("Notifications on this device could not be changed. Try again.")}</p>}
    </section>
  );
}
