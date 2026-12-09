import type { Metadata } from "next";
import { AccountActionLayout } from "@/features/auth/presentation/components/AccountActionLayout";
import { VerifyEmailForm } from "@/features/auth/presentation/components/VerifyEmailForm";

export const metadata: Metadata = { title: "Verify email | JobBoard", referrer: "no-referrer", robots: { index: false } };

export default function VerifyEmailPage() {
  return (
    <AccountActionLayout title="Verify email">
      <VerifyEmailForm />
    </AccountActionLayout>
  );
}
