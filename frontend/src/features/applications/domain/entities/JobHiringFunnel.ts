export interface HiringReportDates {
  from?: string;
  to?: string;
}

export interface WorkspaceHiringFunnel {
  from: string | null;
  to: string | null;
  stages: {
    applications: number;
    reviewed: number;
    shortlisted: number;
    interviews: number;
    offers: number;
    hires: number;
    rejections: number;
    withdrawals: number;
  };
  conversion: {
    applicationToShortlist: number | null;
    shortlistToInterview: number | null;
    interviewToOffer: number | null;
    offerToHire: number | null;
  };
  averageDaysToHire: number | null;
  sources?: { source: string; applications: number }[];
  campaignFunnel?: { campaign: string; opened: number; started: number; submitted: number }[];
}

export interface JobHiringFunnel extends WorkspaceHiringFunnel {
  listing: { id: number; title: string };
}
