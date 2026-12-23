import type { Metadata } from "next";
import { AccountActionLayout } from "@/features/auth/presentation/components/AccountActionLayout";
import { PasswordRecoveryForm } from "@/features/auth/presentation/components/PasswordRecoveryForm";

export const metadata: Metadata = { title: "Reset password | JobBoard", referrer: "no-referrer", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <AccountActionLayout title="Reset password">
      <PasswordRecoveryForm mode="reset" />
    </AccountActionLayout>
  );
}
