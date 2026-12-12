import { it, expect } from "vitest";
import { nextDigest } from "@/features/jobs/presentation/components/DigestSchedule";
it("previews weekly local delivery and rejects invalid zones", () => {
  expect(
    nextDigest("Asia/Bangkok", "08:00", "weekly", "2026-12-01", new Date("2026-12-02T05:00Z")),
  ).toContain("2026-12-08 08:00");
  expect(nextDigest("Bad/Zone", "08:00", "daily")).toBeNull();
});
