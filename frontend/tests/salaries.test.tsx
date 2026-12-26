import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Salaries from "@/app/jobs/salaries/page";
import { readSalaryInsights } from "@/features/jobs/composition/publicJobDependencies";

const cookies = vi.hoisted(() => new Map<string, { value: string }>());
vi.mock("next/headers", () => ({ cookies: async () => cookies }));
vi.mock("@/features/jobs/composition/publicJobDependencies", () => ({ readSalaryInsights: vi.fn() }));

const answer = (groups: object[]) => ({ months: 12, minimumJobs: 5, minimumCompanies: 3, categories: ["Food"], groups }) as Awaited<ReturnType<typeof readSalaryInsights>>;
const group = { category: "Food", location: null, jobs: 12, low: 20000, median: 25000, high: 30000 };
const page = async (query = {}) => html(await Salaries({ params: Promise.resolve({}), searchParams: Promise.resolve(query) }));

it("lists categories that open their locations", async () => {
  vi.mocked(readSalaryInsights).mockResolvedValue(answer([group]));
  const all = await page();
  expect(all).toContain('href="/jobs/salaries?category=Food"');
  expect(all).toContain("25,000");

  vi.mocked(readSalaryInsights).mockResolvedValue(answer([group, { ...group, location: "Bangkok" }]));
  const food = await page({ category: " Food " });
  expect(readSalaryInsights).toHaveBeenLastCalledWith("Food");
  expect(food).toContain("All locations</th>");
  expect(food).toContain("Bangkok</th>");
  expect(food).toContain('href="/jobs?category=Food"');
});

it("says why there is nothing to show", async () => {
  vi.mocked(readSalaryInsights).mockResolvedValue(answer([]));
  expect(await page()).toContain("There are not enough jobs");
  vi.mocked(readSalaryInsights).mockResolvedValue(null);
  expect(await page({ category: ["a", "b"] })).toContain('role="alert"');
});
