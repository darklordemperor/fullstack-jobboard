import { AccountActionLayout } from "@/features/auth/presentation/components/AccountActionLayout";
import { PasswordRecoveryForm } from "@/features/auth/presentation/components/PasswordRecoveryForm";

export default function ForgotPasswordPage() {
  return (
    <AccountActionLayout title="Forgot your password?">
      <PasswordRecoveryForm mode="request" />
    </AccountActionLayout>
  );
}
