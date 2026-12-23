export type InterviewStatus = "scheduled" | "confirmed" | "cancelled" | "completed" | "declined" | "no_show";

export interface RescheduleProposal {
  id: string;
  scheduledAt: string;
  timezone: string;
  reason: string | null;
  requestedAt: string;
  status: "pending" | "accepted" | "rejected";
  resolvedAt: string | null;
}

export interface Interview {
  id: number;
  jobApplicationId: number;
  jobListing: { id: number; title: string };
  employer: { id: number; name: string };
  candidate: { id: number; name: string; email: string };
  scheduledAt: string;
  endsAt: string;
  durationMinutes: number;
  timezone: string;
  calendarSequence?: number;
  previousSlot?: { startsAt: string; endsAt: string; timezone: string } | null;
  location: string;
  notes: string | null;
  status: InterviewStatus;
  confirmedAt: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  declinedAt: string | null;
  noShowAt: string | null;
  canCandidateRespond: boolean;
  canRecordOutcome: boolean;
  rescheduleProposal: RescheduleProposal | null;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewCounts {
  total: number;
  scheduled: number;
  confirmed: number;
  cancelled: number;
  completed: number;
  declined: number;
  noShow: number;
}

export interface InterviewPage {
  items: Interview[];
  pagination: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
  counts: InterviewCounts;
}
