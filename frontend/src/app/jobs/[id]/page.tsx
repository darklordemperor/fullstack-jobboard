import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicJobListing } from "@/features/jobs/composition/publicJobDependencies";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";

export const dynamic = "force-dynamic";

export default async function PublicJobDetailsPage({ params }: PageProps<"/jobs/[id]">) {
  const language = await readJobSearchLanguageCookie();
  const { id } = await params;
  const jobId = /^\d+$/.test(id) ? Number(id) : NaN;
  if (!Number.isSafeInteger(jobId) || jobId < 1) notFound();

  const listing = await getPublicJobListing(jobId);
  if (!listing) notFound();
  const applicationPath = "/jobseeker/browse/" + jobId;

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <Link href="/jobs" className="text-sm font-semibold text-emerald-700 hover:underline">← {jobSearchText(language, "Back to job search")}</Link>
      <JobListingDetailsPanel language={language} jobListing={listing}>
        <h2 className="text-lg font-bold">{jobSearchText(language, "Apply for this role")}</h2>
        <Link href={applicationPath} className="mt-3 inline-flex w-full justify-center rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
          {jobSearchText(language, "Apply now")}
        </Link>
        <Link href={{ pathname: "/register", query: { next: applicationPath } }} className="mt-3 block text-center text-sm font-semibold text-emerald-700 hover:underline">
          {jobSearchText(language, "Create a jobseeker account")}
        </Link>
      </JobListingDetailsPanel>
    </main>
  );
}
