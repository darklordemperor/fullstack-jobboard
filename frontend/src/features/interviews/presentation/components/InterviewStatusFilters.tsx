import type { InterviewCounts, InterviewStatus } from "@/features/interviews/domain/entities/Interview";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

interface Props {
  counts: InterviewCounts;
  status?: InterviewStatus;
  scheduledLabel: "Pending confirm" | "Awaiting confirmation";
  filter: (status?: InterviewStatus) => void;
}

export function InterviewStatusFilters({ counts, status, scheduledLabel, filter }: Props) {
  const t = useJobBoardText();
  if (!counts.total) return null;

  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {([
        ["All interviews", counts.total, undefined],
        [scheduledLabel, counts.scheduled, "scheduled"],
        ["Confirmed", counts.confirmed, "confirmed"],
        ["Completed", counts.completed, "completed"],
        ["Cancelled", counts.cancelled, "cancelled"],
        ["Declined", counts.declined, "declined"],
        ["No-show", counts.noShow, "no_show"],
      ] as const).map(([label, value, statusFilter]) => (
        <button
          key={label}
          type="button"
          aria-pressed={status === statusFilter}
          onClick={() => filter(statusFilter)}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full border bg-white px-3 py-2 transition ${
            status === statusFilter
              ? "border-emerald-500 ring-2 ring-emerald-100"
              : "border-slate-200 hover:border-emerald-200"
          }`}
        >
          <span className="text-sm font-medium text-slate-700">{t(label)}</span>
          <span className="text-sm font-bold tabular-nums">{value}</span>
        </button>
      ))}
    </div>
  );
}
