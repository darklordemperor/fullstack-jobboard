import { jobPageNumber, jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicCompanyProfiles } from "@/features/jobs/composition/publicJobDependencies";
import { FollowCompanyButton } from "@/features/jobs/presentation/components/FollowCompanyButton";
import { JobListingCard } from "@/features/jobs/presentation/components/JobListingCard";

export const dynamic = "force-dynamic";

export default async function PublicCompanyPage({ params, searchParams }: PageProps<"/jobs/companies/[id]">) {
  const language = await readJobSearchLanguageCookie();
  const { id } = await params;
  const companyId = /^\d+$/.test(id) ? Number(id) : Number.NaN;
  if (!Number.isSafeInteger(companyId) || companyId < 1) notFound();

  const query = await searchParams;
  const requestedPage = typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  const company = await publicCompanyProfiles.getPublic(companyId, Math.max(1, Math.min(requestedPage, 100000)));
  if (!company) notFound();

  const { profile, jobs, pagination } = company;
  const paginationHref = (page: number) => `/jobs/companies/${companyId}?page=${page}`;

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <Link href="/jobs" className="text-sm font-semibold text-emerald-700 hover:underline">← {jobSearchText(language, "Back to job search")}</Link>
      <header className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          {profile.logoUrl ? (
            <Image src={profile.logoUrl} alt={language === "th" ? `โลโก้ ${profile.name}` : `${profile.name} logo`} width={80} height={80} unoptimized className="size-20 rounded-lg border border-slate-200 object-contain" />
          ) : null}
          <h1 className="min-w-0 text-3xl font-bold tracking-tight text-slate-950 [overflow-wrap:anywhere]">{profile.name}</h1>
        </div>
        <p className="mt-5 whitespace-pre-wrap leading-7 text-slate-700 [overflow-wrap:anywhere]">{profile.description}</p>
        {profile.website ? (
          <a href={profile.website} rel="noopener noreferrer" className="mt-4 inline-flex font-semibold text-emerald-800 underline underline-offset-4">{jobSearchText(language, "Visit company website")}</a>
        ) : null}
        <FollowCompanyButton companyId={companyId} />
      </header>
      <section aria-labelledby="company-jobs" className="mt-8 space-y-4">
        <h2 id="company-jobs" className="text-xl font-bold">{jobSearchText(language, "Open jobs")}</h2>
        {jobs.length === 0 ? <p className="text-slate-700">{jobSearchText(language, pagination.total === 0 ? "This company has no open jobs right now." : "No jobs on this page.")}</p> : null}
        {jobs.map((job) => <JobListingCard language={language} key={job.id} job={{ ...job, employerName: profile.name }} href={`/jobs/${job.id}`} />)}
        {pagination.lastPage > 1 || pagination.currentPage > 1 ? (
          <nav aria-label={jobSearchText(language, "Company job pages")} className="flex flex-wrap items-center gap-4 text-sm">
            {pagination.currentPage > 1 ? <Link href={paginationHref(Math.min(pagination.currentPage - 1, pagination.lastPage))} className="font-semibold text-emerald-800 underline">{jobSearchText(language, "Previous")}</Link> : null}
            <span>{jobPageNumber(language, pagination.currentPage, pagination.lastPage)}</span>
            {pagination.currentPage < pagination.lastPage ? <Link href={paginationHref(pagination.currentPage + 1)} className="font-semibold text-emerald-800 underline">{jobSearchText(language, "Next")}</Link> : null}
          </nav>
        ) : null}
      </section>
    </main>
  );
}
