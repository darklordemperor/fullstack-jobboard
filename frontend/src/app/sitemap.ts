import type { MetadataRoute } from "next";
import { getPublicJobSitemapIds } from "@/features/jobs/composition/publicJobDependencies";
import { publicJobUrl } from "@/features/jobs/presentation/publicJobUrl";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await getPublicJobSitemapIds();
  return ["/jobs", "/jobs/salaries", ...ids.map((id) => `/jobs/${id}`)].map((path) => ({ url: publicJobUrl(path) }));
}
