import type { AuthRepository } from "@/features/auth/application/ports/AuthRepository";

export class LogoutUser {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly turnOffDeviceNotifications: () => Promise<unknown> = async () => undefined,
  ) {}

  async execute(): Promise<void> {
    // Needs the session, so it comes first. Signing out matters more, so a failure is ignored.
    await this.turnOffDeviceNotifications().catch(() => undefined);
    await this.authRepository.logout();
  }
}
