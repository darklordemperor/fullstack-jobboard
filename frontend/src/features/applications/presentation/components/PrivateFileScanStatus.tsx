import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

const labels = {
  pending: "Waiting for file scan",
  rejected: "File did not pass scanning",
  unavailable: "File scanning will retry",
};

export function PrivateFileScanStatus({ status }: { status?: string }) {
  const t = useJobBoardText();
  if (status !== "pending" && status !== "rejected" && status !== "unavailable") return null;
  return <span className="text-sm font-semibold text-slate-700">{t(labels[status])}</span>;
}
