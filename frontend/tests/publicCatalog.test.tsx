import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, it, vi } from "vitest";
import PublicJobs from "@/app/jobs/page";
import PublicJob from "@/app/jobs/[id]/page";
import Company from "@/app/jobs/companies/[id]/page";
import { searchPublicJobs, publicCompanyProfiles, getPublicJobListing } from "@/features/jobs/composition/publicJobDependencies";
import { contractResponse } from "./contractResponses";

vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("@/features/jobs/composition/publicJobDependencies", () => ({
  searchPublicJobs: { execute: vi.fn() }, publicCompanyProfiles: { getPublic: vi.fn() }, getPublicJobListing: vi.fn(),
}));

const params = (id: string, query = {}) => ({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) });
const job = {
  id: 42, title: "Engineer", employerName: "Example", employmentType: "remote" as const, category: "Tech", location: "Bangkok",
  salary: { currency: "THB", minimum: 40000, maximum: 60000 }, publishedAt: "2026-10-01T12:00:00Z",
};
const paginate = (total: number) => ({ currentPage: 2, perPage: 8, lastPage: 3, total });

it.each([0, 1, 17])("handles public catalog availability and pagination for %i results", async total => {
  vi.mocked(searchPublicJobs.execute).mockResolvedValue({
    items: total === 17 ? [job] : [], pagination: paginate(total), facets: { locations: [], categories: [], employmentTypes: ["remote"] },
  });
  const result = html(await PublicJobs(params("", { location: "Bangkok", category: "Tech", page: "2", salaryCap: "50000", postedWithinDays: "7" })));
  expect(result).toContain(total === 17 ? 'href="/jobs/42"' : total === 0 ? "No jobs match" : "no listings on this page");
  expect(result).toContain("Bangkok");
  expect(result).toContain("Next");
});

it("keeps search parameters in the retry link after a catalog error", async () => {
  vi.mocked(searchPublicJobs.execute).mockRejectedValue(new Error("offline"));
  expect(html(await PublicJobs(params("", { keyword: "engineer" })))).toContain('href="/jobs?keyword=engineer"');
});

it.each(["0", "invalid", "9007199254740992"])("rejects invalid public route ID %s", async id => {
  await expect(Company(params(id))).rejects.toThrow();
  await expect(PublicJob(params(id))).rejects.toThrow();
});

it("returns a missing page for removed companies and jobs", async () => {
  vi.mocked(getPublicJobListing).mockResolvedValue(null);
  vi.mocked(publicCompanyProfiles.getPublic).mockResolvedValue(null);
  await expect(PublicJob(params("42"))).rejects.toThrow();
  await expect(Company(params("42"))).rejects.toThrow();
});

it("preserves the job destination when signing in to apply", async () => {
  const data = contractResponse("get", "/job-listings/42", "populated") as { data: NonNullable<Awaited<ReturnType<typeof getPublicJobListing>>> };
  vi.mocked(getPublicJobListing).mockResolvedValue(data.data);
  expect(html(await PublicJob(params("42")))).toContain("next=%2Fjobseeker%2Fbrowse%2F42");
});

it.each([0, 1, 17])("renders company profile links and openings with %i results", async total => {
  vi.mocked(publicCompanyProfiles.getPublic).mockResolvedValue({
    profile: { id: 3, name: "Example", description: "Company profile", website: total ? "https://example.test" : null, logoUrl: total ? "/logo.png" : null },
    jobs: total === 17 ? [job] : [], pagination: paginate(total),
  });
  const result = html(await Company(params("3", { page: "800000" })));
  expect(publicCompanyProfiles.getPublic).toHaveBeenCalledWith(3, 100000);
  expect(result).toContain(total === 17 ? 'href="/jobs/42"' : total === 0 ? "no open jobs" : "No jobs on this page");
  expect(result).toContain("/jobs/companies/3?page=3");
});
