import { it, expect } from "vitest";
import { nextDigest } from "@/features/jobs/presentation/components/DigestSchedule";
it("previews weekly local delivery and rejects invalid zones", () => {
  expect(
    nextDigest("Asia/Bangkok", "08:00", "weekly", "2026-12-01", new Date("2026-12-02T05:00Z")),
  ).toContain("2026-12-08 08:00");
  expect(nextDigest("Bad/Zone", "08:00", "daily")).toBeNull();
});
import { calendarFile } from "@/features/jobs/presentation/components/CandidateCalendar";
it("exports all-day deadlines and escapes calendar fields", () => {
  const file = calendarFile([
    { key: "job-1", kind: "Job", title: "Title, test\nBEGIN:VEVENT", start: "2026-12-31", minutes: 0 },
  ]);
  expect(file).toContain("DTEND;VALUE=DATE:20270101");
  expect(file.match(/^BEGIN:VEVENT/gm)).toHaveLength(1);
});
import { cell } from "@/features/employer/presentation/recruitmentReport";
it("quotes CSV text and prevents formula interpretation", () => {
  expect(cell("=SUM(1,2)")).toBe('"\'=SUM(1,2)"');
  expect(cell('A"B')).toBe('"A""B"');
});
