import { DashboardRoleGuard } from "@/features/auth/presentation/components/DashboardRoleGuard";
import { DashboardSessionHeader } from "@/features/auth/presentation/components/DashboardSessionHeader";
import { EmailVerificationBanner } from "@/features/auth/presentation/components/EmailVerificationBanner";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col">
      <DashboardSessionHeader />
      <EmailVerificationBanner />
      <div className="flex-1">
        <DashboardRoleGuard>{children}</DashboardRoleGuard>
      </div>
    </div>
  );
}
