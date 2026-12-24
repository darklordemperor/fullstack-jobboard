import type { UserRole } from "@/features/auth/domain/entities/User";

export interface LoginCredentials {
  email: string;
  password: string;
  /** Authenticator or recovery code, when the account asks for one. */
  twoFactorCode?: string;
}

export interface RegisterUserData extends Omit<LoginCredentials, "twoFactorCode"> {
  locale?: "en" | "th";
  name: string;
  passwordConfirmation: string;
  role: Exclude<UserRole, "admin">;
}

export interface UpdateProfileData {
  name: string;
  email: string;
  currentPassword?: string | null;
  newPassword?: string | null;
  newPasswordConfirmation?: string | null;
}
