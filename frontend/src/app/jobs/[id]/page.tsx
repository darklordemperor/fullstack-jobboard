import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";
import { jobPosting } from "@/features/jobs/presentation/jobPosting";
import { publicJobUrl } from "@/features/jobs/presentation/publicJobUrl";
import { readApplicationCampaign } from "@/features/jobs/presentation/applicationCampaign";
import { CampaignEvent } from "@/features/jobs/presentation/components/CampaignEvent";
import { GuestJobView } from "@/features/jobs/presentation/components/GuestJobView";
import { SimilarJobs } from "@/features/jobs/presentation/components/SimilarJobs";
import { listSimilarPublicJobs } from "@/features/jobs/composition/publicJobDependencies";
import { ShareJobButton } from "@/features/jobs/presentation/components/ShareJobButton";
import { getListing } from "./getListing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const listing = await getListing((await params).id);
  const title = `${listing.title} at ${listing.employerName} | JobBoard`;
  const description = Array.from(listing.description.trim().replace(/\s+/g, " "));
  const summary = description.length > 160 ? `${description.slice(0, 159).join("")}…` : description.join("");
  const canonical = publicJobUrl(`/jobs/${listing.id}`);

  return { metadataBase: new URL(publicJobUrl("/")), title, description: summary, alternates: { canonical }, openGraph: { title, description: summary, url: canonical } };
}

async function SimilarPublicJobs({ listing, language }: Readonly<{ listing: number; language: JobSearchLanguage }>) {
  return <SimilarJobs jobs={await listSimilarPublicJobs.execute(listing)} path="/jobs" language={language} />;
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
      <GuestJobView listing={listing.id} />
      {campaign && <CampaignEvent listing={listing.id} campaign={campaign} event="opened" />}
      <Link href="/jobs" className="text-sm font-semibold text-emerald-700 hover:underline">← {jobSearchText(language, "Back to job search")}</Link>
      <JobListingDetailsPanel language={language} jobListing={listing} share={<ShareJobButton listingId={listing.id} title={listing.title} />}>
        <h2 className="text-lg font-bold">{jobSearchText(language, "Apply for this role")}</h2>
        <Link href={applicationPath} className="mt-3 inline-flex w-full justify-center rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
          {jobSearchText(language, "Apply now")}
        </Link>
        <Link href={{ pathname: "/register", query: { next: applicationPath } }} className="mt-3 block text-center text-sm font-semibold text-emerald-700 hover:underline">
          {jobSearchText(language, "Create a jobseeker account")}
        </Link>
      </JobListingDetailsPanel>
      <Suspense>
        <SimilarPublicJobs listing={listing.id} language={language} />
      </Suspense>
    </main>
  );
}
