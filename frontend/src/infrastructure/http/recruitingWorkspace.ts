export interface RecruitingWorkspaceSelection {
  ownerId: number;
  ownerName: string;
  manageListings: boolean;
  manageApplications: boolean;
}

const storageKey = "jobboard.recruiting-workspace";
const changeEvent = "jobboard:recruiting-workspace";

export function workspaceSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function parseWorkspace(snapshot: string | null): RecruitingWorkspaceSelection | null {
  if (!snapshot) return null;
  try {
    const value = JSON.parse(snapshot) as Partial<RecruitingWorkspaceSelection> | null;
    if (value && typeof value.ownerId === "number" && Number.isSafeInteger(value.ownerId) && value.ownerId > 0 &&
      typeof value.ownerName === "string" && typeof value.manageListings === "boolean" && typeof value.manageApplications === "boolean") {
      return { ownerId: value.ownerId, ownerName: value.ownerName, manageListings: value.manageListings, manageApplications: value.manageApplications };
    }
  } catch {
    return null;
  }
  return null;
}

export function selectRecruitingWorkspace(workspace: RecruitingWorkspaceSelection | null): boolean {
  try {
    if (workspace) window.sessionStorage.setItem(storageKey, JSON.stringify(workspace));
    else window.sessionStorage.removeItem(storageKey);
    window.dispatchEvent(new Event(changeEvent));
    return true;
  } catch {
    return false;
  }
}

export function subscribeRecruitingWorkspace(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  return () => window.removeEventListener(changeEvent, listener);
}
