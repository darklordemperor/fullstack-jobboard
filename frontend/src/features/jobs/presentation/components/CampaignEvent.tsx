"use client";

import { useEffect } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import { createBrowserUuid } from "@/infrastructure/http/createBrowserUuid";

export function CampaignEvent({ listing, campaign, event }: { listing: number; campaign: string; event: "opened" | "started" }) {
  useEffect(() => {
    async function record() {
      const storageKey = `jobboard.campaign.${listing}.${campaign}`;
      const visitKey = sessionStorage.getItem(storageKey) ?? createBrowserUuid();
      sessionStorage.setItem(storageKey, visitKey);
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`/api/v1/job-listings/${listing}/campaign-events`, { campaign, event, visitKey });
    }
    void record().catch(() => {
      // Analytics must never block an application or public listing.
    });
  }, [campaign, event, listing]);
  return null;
}
