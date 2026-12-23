"use client";

import { create } from "zustand";
import {
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/features/notifications/composition/notificationDependencies";
import type {
  AppNotification,
  NotificationCollection,
} from "@/features/notifications/domain/entities/Notification";

export interface NotificationsUseCasePort {
  listNotifications: {
    execute(page?: number, perPage?: number): Promise<NotificationCollection>;
  };
  markNotificationAsRead: {
    execute(id: string): Promise<AppNotification>;
  };
  markAllNotificationsAsRead: {
    execute(): Promise<void>;
  };
}

export type NotificationsStatus = "idle" | "loading" | "ready" | "error";

export interface NotificationsStoreState {
  items: AppNotification[];
  unreadCount: number;
  status: NotificationsStatus;
  error: string | null;
  loadNotifications: (force?: boolean) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  resetNotifications: () => void;
}

export function createNotificationsStore(useCases: NotificationsUseCasePort) {
  let loading: Promise<void> | null = null;
  let sessionRevision = 0;

  return create<NotificationsStoreState>((set, get) => ({
    items: [],
    unreadCount: 0,
    status: "idle",
    error: null,

    loadNotifications: async (force = false) => {
      if (loading) return loading;
      if (!force && get().status === "ready") return;

      const revision = sessionRevision;
      set({ status: "loading", error: null });

      loading = useCases.listNotifications.execute(1, 20).then((result) => {
        if (sessionRevision !== revision) return;
        set({
          items: result.items,
          unreadCount: result.unreadCount,
          status: "ready",
          error: null,
        });
      }).catch((error: unknown) => {
        if (sessionRevision !== revision) return;
        set({
          status: "error",
          error:
            error instanceof Error
              ? error.message
              : "Unable to load notifications.",
        });
      }).finally(() => {
        if (sessionRevision === revision) loading = null;
      });

      return loading;
    },

    markAsRead: async (id: string) => {
      const revision = sessionRevision;
      const previousItems = get().items;
      const previousUnread = get().unreadCount;
      if (!previousItems.some((item) => item.id === id && !item.readAt)) return;

      // Optimistic update
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id
            ? { ...item, readAt: item.readAt ?? new Date().toISOString() }
            : item,
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));

      try {
        const updated = await useCases.markNotificationAsRead.execute(id);
        if (sessionRevision !== revision) return;
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, readAt: updated.readAt } : item,
          ),
        }));
      } catch {
        if (sessionRevision !== revision) return;
        // Rollback on failure
        set({
          items: previousItems,
          unreadCount: previousUnread,
        });
      }
    },

    markAllAsRead: async () => {
      const revision = sessionRevision;
      const previousItems = get().items;
      const previousUnread = get().unreadCount;
      const now = new Date().toISOString();

      // Optimistic update
      set((state) => ({
        items: state.items.map((item) => ({
          ...item,
          readAt: item.readAt ?? now,
        })),
        unreadCount: 0,
      }));

      try {
        await useCases.markAllNotificationsAsRead.execute();
      } catch {
        if (sessionRevision !== revision) return;
        set({
          items: previousItems,
          unreadCount: previousUnread,
        });
      }
    },

    resetNotifications: () => {
      sessionRevision += 1;
      loading = null;
      set({
        items: [],
        unreadCount: 0,
        status: "idle",
        error: null,
      });
    },
  }));
}

export const useNotificationsStore = createNotificationsStore({
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
});
