import { PeopleDirectory } from "@/features/applications/presentation/components/PeopleDirectory";

export default async function PeoplePage({ searchParams }: PageProps<"/dashboard/people">) {
  const values = await searchParams;
  const search = typeof values.search === "string" ? values.search.slice(0, 100) : "";
  const page = Math.max(1, Math.trunc(Number(values.page)) || 1);

  return <PeopleDirectory key={`${page} ${search}`} search={search} page={page} />;
}
