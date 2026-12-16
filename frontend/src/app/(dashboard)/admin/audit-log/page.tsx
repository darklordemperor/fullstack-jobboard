"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { AdminAuditLogPanel } from "@/features/admin/presentation/components/AdminAuditLogPanel";

export default function AdminAuditLogPage() {
  const t = useJobBoardText();
  return (
    <main aria-label={t("Admin audit log")} className="mx-auto max-w-7xl space-y-4 px-5 py-8">
      <Link href="/admin/dashboard" className="text-sm font-bold text-emerald-800 underline">{t("← Back to dashboard")}</Link>
      <AdminAuditLogPanel fullPage />
    </main>
  );
}
