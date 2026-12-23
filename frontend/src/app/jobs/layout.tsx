import { JobBoardIcon } from "@/components/ui/JobBoardIcon";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { JobSearchLanguagePicker } from "@/infrastructure/localization/JobSearchLanguagePicker";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import type { ReactNode } from "react";
import Link from "next/link";

export default async function PublicJobsLayout({ children }: { children: ReactNode }) {
  const language = await readJobSearchLanguageCookie();
  return (
    <div lang={language} className="flex min-h-screen flex-col bg-slate-50 text-slate-950">
      <header className="border-b border-slate-800 bg-brand-surface">
        <nav aria-label={jobSearchText(language, "Public navigation")} className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-8">
          <Link href="/jobs" className="inline-flex items-center gap-2 text-sm font-bold text-white">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500 text-slate-950">
              <JobBoardIcon name="jobboard" className="size-5" />
            </span>
            <span className="max-sm:sr-only">JobBoard</span>
          </Link>
          <div className="flex flex-wrap items-center gap-1 text-xs font-semibold sm:gap-2 sm:text-sm">
            <JobSearchLanguagePicker language={language} />
            <Link href="/login" className="rounded-md px-2 py-2.5 sm:px-3 text-slate-100 hover:bg-white/10">{jobSearchText(language, "Sign in")}</Link>
            <Link href="/register" className="rounded-md bg-emerald-500 px-2 py-2.5 sm:px-3 text-slate-950 hover:bg-emerald-400">{jobSearchText(language, "Create account")}</Link>
          </div>
        </nav>
      </header>
      {children}
    </div>
  );
}
