"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** Goes inside a Link and shows that the next page is on its way. */
export function LinkPendingLabel({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span aria-busy={pending || undefined} className={pending ? "opacity-60 motion-safe:animate-pulse" : undefined}>{children}</span>;
}
