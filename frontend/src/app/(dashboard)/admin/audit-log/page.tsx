import Link from "next/link";
import { AdminAuditLogPanel } from "@/features/admin/presentation/components/AdminAuditLogPanel";

export default function AdminAuditLogPage() {
  return (
    <main aria-label="Admin audit log" className="mx-auto max-w-7xl space-y-4 px-5 py-8">
      <Link href="/admin/dashboard" className="text-sm font-bold text-emerald-800 underline">← Back to dashboard</Link>
      <AdminAuditLogPanel fullPage />
    </main>
  );
}
