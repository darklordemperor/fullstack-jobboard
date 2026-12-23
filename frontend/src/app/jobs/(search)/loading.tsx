"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

// Only the job list streams. The job and company pages must be able to answer 404,
// which is impossible once a loading page has been sent.
export default function PublicJobsLoading() {
  const language = useJobSearchLanguage();
  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8">
      <LoadingSkeleton label={jobSearchText(language, "Loading job listings")} shape="cards" count={5} />
    </main>
  );
}
