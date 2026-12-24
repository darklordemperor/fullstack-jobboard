export type UserRole = "employer" | "jobseeker" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  /** An admin who must turn on two-factor sign-in before doing anything else. */
  twoFactorSetupRequired?: boolean;
  locale?: "en" | "th";
  createdAt: string;
}
