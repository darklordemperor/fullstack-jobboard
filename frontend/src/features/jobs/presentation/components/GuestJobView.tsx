"use client";

import { useEffect } from "react";
import { bangkokDay } from "@/components/ui/reportPeriod";
import { apiClient } from "@/infrastructure/http/apiClient";

/** Adds one to the views of a public job, at most once a day in this tab. Sends nothing about the visitor and starts no session. */
export function GuestJobView({ listing }: Readonly<{ listing: number }>) {
  useEffect(() => {
    async function count() {
      const key = `jobboard.viewed.${listing}`;
      if (sessionStorage.getItem(key) === bangkokDay(0)) return;
      sessionStorage.setItem(key, bangkokDay(0));
      await apiClient.post(`/api/v1/job-listings/${listing}/views`);
    }
    void count().catch(() => {
      // Reading a job does not depend on statistics.
    });
  }, [listing]);
  return null;
}
