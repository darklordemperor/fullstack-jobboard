import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublicJobListing } from "@/features/jobs/composition/publicJobDependencies";

export const getListing = cache(async (id: string) => {
  const jobId = /^\d+$/.test(id) ? Number(id) : Number.NaN;
  if (!Number.isSafeInteger(jobId) || jobId < 1) notFound();

  const listing = await getPublicJobListing(jobId);
  if (!listing) notFound();
  return listing;
});
