import type { Metadata } from "next";
import Link from "next/link";
import { readSalaryInsights } from "@/features/jobs/composition/publicJobDependencies";
import { formatSalary } from "@/features/jobs/presentation/jobListingPresentation";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";

export const metadata: Metadata = {
  title: "Salary information | JobBoard",
  description: "Typical monthly salaries in job posts, by category and location.",
  alternates: { canonical: "/jobs/salaries" },
};

export default async function SalariesPage({ searchParams }: PageProps<"/jobs/salaries">) {
  const language = await readJobSearchLanguageCookie();
  const t = (message: string) => jobSearchText(language, message);
  const { category } = await searchParams;
  const chosen = typeof category === "string" ? category.trim().slice(0, 100) || undefined : undefined;
  const insights = await readSalaryInsights(chosen);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <Link href="/jobs" className="text-sm font-semibold text-emerald-700 hover:underline">← {t("Back to job search")}</Link>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">{t("Salary information")}</h1>
      <p className="mt-2 max-w-3xl text-slate-600">{t("Monthly salaries that companies put in their job posts during the last 12 months.")}</p>
      {!insights && <p role="alert" className="mt-6">{t("Salary information is unavailable. Please try again in a moment.")}</p>}
      {insights && (
        <>
          <form action="/jobs/salaries" className="mt-6 flex flex-wrap items-end gap-3">
            <label className="grid min-w-0 gap-2 text-sm font-semibold">
              {t("Category")}
              <select name="category" defaultValue={chosen ?? ""} className="h-11 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:ring-2 focus:ring-emerald-600">
                <option value="">{t("All categories")}</option>
                {insights.categories.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <button type="submit" className="h-11 rounded-md bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800">{t("Show salaries")}</button>
          </form>
          {insights.groups.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">{t("There are not enough jobs to show salaries here yet.")}</p>
          ) : (
            <div role="region" aria-label={t("Salary information")} tabIndex={0} className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-slate-600"><tr>
                  {[chosen ? "Location" : "Category", "Median", "Half of the jobs pay", "Jobs"].map((name) => <th key={name} scope="col" className="px-4 py-3 font-semibold">{t(name)}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {insights.groups.map((group) => (
                    <tr key={group.location ?? group.category}>
                      <th scope="row" className="px-4 py-3 font-semibold [overflow-wrap:anywhere]">
                        {chosen ? group.location ?? t("All locations") : (
                          <Link href={{ pathname: "/jobs/salaries", query: { category: group.category } }} className="text-emerald-800 underline underline-offset-4">{group.category}</Link>
                        )}
                      </th>
                      <td className="whitespace-nowrap px-4 py-3 font-bold">{formatSalary(group.median, "THB", language)}</td>
                      <td className="whitespace-nowrap px-4 py-3">{formatSalary(group.low, "THB", language)} – {formatSalary(group.high, "THB", language)}</td>
                      <td className="px-4 py-3">{group.jobs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {chosen && <Link href={{ pathname: "/jobs", query: { category: chosen } }} className="mt-5 inline-block font-semibold text-emerald-800 underline underline-offset-4">{t("See open jobs in this category")}</Link>}
          <p className="mt-6 max-w-3xl text-sm text-slate-600">{t("Each job counts with the middle of its advertised range. Part-time jobs and internships are left out. A group appears only with at least 5 jobs from 3 companies, and no company may have more than half of them.")}</p>
        </>
      )}
    </main>
  );
}
