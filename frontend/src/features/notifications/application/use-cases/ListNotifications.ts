import type { NotificationRepository } from "@/features/notifications/application/ports/NotificationRepository";
import type { NotificationCollection } from "@/features/notifications/domain/entities/Notification";

export class ListNotifications {
  constructor(private readonly repository: NotificationRepository) {}

  execute(page?: number, perPage?: number, type?: string): Promise<NotificationCollection> {
    return type ? this.repository.list(page, perPage, type) : this.repository.list(page, perPage);
  }
}
