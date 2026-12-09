import { describe, expect, it } from "vitest";
import type { Interview } from "../entities/Interview";
import {
  buildInterviewCalendarInvite,
  getInterviewCalendarFileName,
} from "./interviewCalendarInvite";

const interview: Interview = {
  id: 14,
  jobApplicationId: 22,
  jobListing: { id: 5, title: "Senior Platform Engineer, Payments" },
  employer: { id: 2, name: "Ascend Money" },
  candidate: { id: 9, name: "Jane Candidate", email: "jane@example.com" },
  scheduledAt: "2026-11-05T03:00:00.000000Z",
  endsAt: "2026-11-05T04:00:00.000000Z",
  durationMinutes: 60,
  timezone: "Asia/Bangkok",
  location: "https://meet.example/platform-interview",
  notes: "Prepare to discuss distributed systems;\nbring architecture diagrams.",
  status: "confirmed",
  confirmedAt: "2026-11-01T02:00:00.000000Z",
  cancelledAt: null,
  completedAt: null,
  declinedAt: null,
  noShowAt: null,
  canCandidateRespond: true,
  canRecordOutcome: false,
  rescheduleProposal: null,
  createdAt: "2026-10-31T01:00:00.000000Z",
  updatedAt: "2026-11-01T02:00:00.000000Z",
};

describe("interviewCalendarInvite", () => {
  it("builds an RFC 5545 iCalendar payload with escaped text and UTC timestamps", () => {
    const ics = buildInterviewCalendarInvite(interview).replace(/\r\n /g, "");

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:jobboard-interview-14@jobboard.local\r\n");
    expect(ics).toContain("SEQUENCE:0\r\n");
    expect(ics).toContain("DTSTART:20261105T030000Z\r\n");
    expect(ics).toContain("DTEND:20261105T040000Z\r\n");
    expect(ics).toContain(
      "SUMMARY:Interview: Senior Platform Engineer\\, Payments (Ascend Money)\r\n",
    );
    expect(ics).toContain("LOCATION:https://meet.example/platform-interview\r\n");
    expect(ics).toContain("STATUS:CONFIRMED\r\n");
    expect(ics).toContain(
      "Notes: Prepare to discuss distributed systems\\;\\nbring architecture diagrams.",
    );
  });

  it("keeps the same event ID across updates and exports cancellation as a free time slot", () => {
    const updated = { ...interview, scheduledAt: "2026-11-06T03:00:00Z", endsAt: "2026-11-06T04:00:00Z", calendarSequence: 2 };
    const ics = buildInterviewCalendarInvite({ ...updated, status: "cancelled", calendarSequence: 3 });
    expect(buildInterviewCalendarInvite(updated)).toContain("SEQUENCE:2\r\n");
    expect(ics).toContain("UID:jobboard-interview-14@jobboard.local\r\n");
    expect(ics).toContain("SEQUENCE:3\r\n");
    expect(ics).toContain("DTSTART:20261106T030000Z\r\n");
    expect(ics).toContain("STATUS:CANCELLED\r\nTRANSP:TRANSPARENT\r\n");
  });

  it("folds UTF-8 content without splitting characters", () => {
    const notes = "ตัวอย่างการสัมภาษณ์".repeat(12);
    const ics = buildInterviewCalendarInvite({ ...interview, notes });
    const encoder = new TextEncoder();
    expect(ics.split("\r\n").every((line) => encoder.encode(line).length <= 75)).toBe(true);
    expect(ics.replace(/\r\n /g, "")).toContain(notes);
  });

  it("generates a normalized .ics file name", () => {
    expect(getInterviewCalendarFileName(interview)).toBe(
      "interview-14-senior-platform-engineer-payments.ics",
    );
  });
});
