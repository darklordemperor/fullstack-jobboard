"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const readLink = () => window.location.hash.slice(1);
const readServerLink = () => "";

export function useAccountLink(): URLSearchParams {
  return new URLSearchParams(useSyncExternalStore(subscribe, readLink, readServerLink));
}
