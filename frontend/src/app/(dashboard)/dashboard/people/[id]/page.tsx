import { notFound } from "next/navigation";
import { PersonProfile } from "@/features/applications/presentation/components/PersonProfile";

export default async function PersonPage({ params }: PageProps<"/dashboard/people/[id]">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  return <PersonProfile key={id} id={Number(id)} />;
}
