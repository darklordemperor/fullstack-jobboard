"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function AccountActionLayout({ title, children }: { title: string; children: ReactNode }) {
  const t = useJobBoardText();
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12 text-slate-950">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link href="/jobs" className="text-sm font-bold text-emerald-700 hover:underline">JobBoard</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">{t(title)}</h1>
        <div className="mt-5 space-y-4">{children}</div>
      </section>
    </main>
  );
}
