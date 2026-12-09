import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";
import { applicationHistoryHref, readApplicationHistoryFilters } from "@/features/applications/presentation/applicationHistoryNavigation";

export default async function CandidateApplicationDetailPage({ params, searchParams }: PageProps<"/jobseeker/applications/[id]">) {
  const [{ id }, values] = await Promise.all([params, searchParams]);
  const filters = readApplicationHistoryFilters({ get: (key) => typeof values[key] === "string" ? values[key] : null });

  return <JobApplicationDetailView key={id} applicationId={Number(id)} viewerRole="jobseeker" candidateBackHref={applicationHistoryHref(filters)} />;
}
