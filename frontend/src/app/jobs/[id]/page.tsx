import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublicJobListing } from "@/features/jobs/composition/publicJobDependencies";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";
import { jobPosting } from "@/features/jobs/presentation/jobPosting";
import { publicJobUrl } from "@/features/jobs/presentation/publicJobUrl";
import { readApplicationCampaign } from "@/features/jobs/presentation/applicationCampaign";
import { CampaignEvent } from "@/features/jobs/presentation/components/CampaignEvent";

export const dynamic = "force-dynamic";

const getListing = cache(async (id: string) => {
  const jobId = /^\d+$/.test(id) ? Number(id) : Number.NaN;
  if (!Number.isSafeInteger(jobId) || jobId < 1) notFound();

  const listing = await getPublicJobListing(jobId);
  if (!listing) notFound();
  return listing;
});

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const listing = await getListing((await params).id);
  const title = `${listing.title} at ${listing.employerName} | JobBoard`;
  const description = Array.from(listing.description.trim().replace(/\s+/g, " "));
  const summary = description.length > 160 ? `${description.slice(0, 159).join("")}…` : description.join("");
  const canonical = publicJobUrl(`/jobs/${listing.id}`);

  return { title, description: summary, alternates: { canonical }, openGraph: { title, description: summary, url: canonical } };
}

export default async function PublicJobDetailsPage({ params, searchParams }: PageProps<"/jobs/[id]">) {
  const language = await readJobSearchLanguageCookie();
  const listing = await getListing((await params).id);
  const structured = jobPosting(listing);
  const attribution = await searchParams;
  const campaign = readApplicationCampaign(attribution.campaign);
  const sourceQuery = campaign ? `?campaign=${campaign}` : attribution.source === "search" ? "?source=search" : "";
  const applicationPath = `/jobseeker/browse/${listing.id}${sourceQuery}`;

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      {structured && <script type="application/ld+json">{structured}</script>}
      {campaign && <CampaignEvent listing={listing.id} campaign={campaign} event="opened" />}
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
