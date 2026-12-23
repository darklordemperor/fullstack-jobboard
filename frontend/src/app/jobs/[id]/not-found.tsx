import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import Link from "next/link";

export default async function JobNotFound() {
  const language = await readJobSearchLanguageCookie();
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8">
      <h1 className="text-3xl font-bold">{jobSearchText(language, "Job listing unavailable")}</h1>
      <p className="mt-3 text-slate-600">{jobSearchText(language, "This listing may have closed or been removed.")}</p>
      <Link href="/jobs" className="mt-5 inline-flex rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">{jobSearchText(language, "Browse open roles")}</Link>
    </main>
  );
}
