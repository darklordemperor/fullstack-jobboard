"use client";

import { useSyncExternalStore } from "react";
import { parseWorkspace, subscribeRecruitingWorkspace, workspaceSnapshot } from "@/infrastructure/http/recruitingWorkspace";

export function useRecruitingWorkspace() {
  return parseWorkspace(useSyncExternalStore(subscribeRecruitingWorkspace, workspaceSnapshot, () => null));
}
