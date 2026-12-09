import type { Interview } from "../entities/Interview";

function formatUtcTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid interview timestamp.");
  }

  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|[\r\n]/g, "\\n");
}

const encoder = new TextEncoder();

function foldContentLine(line: string): string {
  let result = "";
  let length = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (length + size > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += character;
    length += size;
  }
  return result;
}

export function getInterviewCalendarFileName(interview: Interview): string {
  const slug = interview.jobListing.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `interview-${interview.id}-${slug || "schedule"}.ics`;
}

export function buildInterviewCalendarInvite(interview: Interview): string {
  const dtStamp = formatUtcTimestamp(interview.updatedAt || interview.createdAt);
  const dtStart = formatUtcTimestamp(interview.scheduledAt);
  const dtEnd = formatUtcTimestamp(interview.endsAt);
  const cancelled = interview.status === "cancelled" || interview.status === "declined";
  const summary = `${cancelled ? "Cancelled: " : ""}Interview: ${interview.jobListing.title} (${interview.employer.name})`;
  const descriptionParts = [
    `Role: ${interview.jobListing.title}`,
    `Employer: ${interview.employer.name}`,
    `Candidate: ${interview.candidate.name} <${interview.candidate.email}>`,
    `Timezone: ${interview.timezone} (${interview.durationMinutes} minutes)`,
  ];

  if (interview.notes) {
    descriptionParts.push(`Notes: ${interview.notes}`);
  }

  const eventStatus = cancelled ? "CANCELLED" : interview.status === "scheduled" ? "TENTATIVE" : "CONFIRMED";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JobBoard//Interview Schedule//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:jobboard-interview-${interview.id}@jobboard.local`,
    `SEQUENCE:${interview.calendarSequence ?? 0}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(interview.location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
    `STATUS:${eventStatus}`,
    `TRANSP:${cancelled ? "TRANSPARENT" : "OPAQUE"}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(foldContentLine).join("\r\n");
}
