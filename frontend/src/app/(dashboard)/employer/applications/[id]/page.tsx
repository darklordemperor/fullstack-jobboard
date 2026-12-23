import { JobApplicationDetailView } from "@/features/applications/presentation/components/JobApplicationDetailView";

export default async function EmployerApplicationDetailPage({ params }: PageProps<"/employer/applications/[id]">) {
  const { id } = await params;
  return <JobApplicationDetailView key={id} applicationId={Number(id)} viewerRole="employer" />;
}
