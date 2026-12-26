"use client";

import Link from "next/link";
import { JobListingImport } from "@/features/employer/presentation/components/JobListingImport";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export default function ImportJobListingsPage() {
  const t = useJobBoardText();
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <Link href="/employer/jobs" className="font-semibold text-emerald-800 underline">{t("← Back to job listings")}</Link>
      <h1 className="text-2xl font-bold">{t("Import jobs from a file")}</h1>
      <JobListingImport />
    </main>
  );
}
