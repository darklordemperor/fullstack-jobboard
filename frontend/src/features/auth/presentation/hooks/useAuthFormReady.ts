import { useSyncExternalStore } from "react";

function subscribe() {
  return () => {};
}

const clientReady = () => true;
const serverReady = () => false;

export function useAuthFormReady() {
  return useSyncExternalStore(subscribe, clientReady, serverReady);
}
