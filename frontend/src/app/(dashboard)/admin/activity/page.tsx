"use client";

import { AdminActivity } from "@/features/admin/presentation/components/AdminActivity";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export default function AdminActivityPage() {
  const t = useJobBoardText();
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 text-slate-900">
      <div>
        <h1 className="text-3xl font-bold">{t("Activity")}</h1>
        <p className="mt-2 text-sm text-slate-600">{t("What jobseekers and employers did on the platform, as daily totals.")}</p>
      </div>
      <AdminActivity />
    </main>
  );
}
