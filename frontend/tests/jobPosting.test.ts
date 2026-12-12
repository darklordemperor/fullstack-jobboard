import { expect, it } from "vitest";
import { jobPosting } from "@/features/jobs/presentation/jobPosting";

it("serializes monthly pay and untrusted titles only while open", () => {
  const job = { id: 9, title: "</script>", employerName: "ABC", location: "Bangkok", employmentType: "contract", category: "Tech",
    salary: { currency: "THB", minimum: 1, maximum: 5 }, publishedAt: "2026-01-01", status: "published", description: "developer",
    createdAt: "", updatedAt: "", applicationDeadline: "2026-02-01" } as const;
  const text = jobPosting(job, 0)!;
  expect(text).not.toContain("<");
  expect(JSON.parse(text)).toMatchObject({ "@type": "JobPosting", title: job.title, employmentType: "CONTRACTOR", baseSalary: { value: { unitText: "MONTH" } } });
  expect(jobPosting(job, Date.parse(job.applicationDeadline + "T17:00Z"))).toBeNull();
});
