import { expect, it, vi } from "vitest";
import type { AppNotification, NotificationCollection } from "@/features/notifications/domain/entities/Notification";
import { createNotificationsStore } from "@/features/notifications/presentation/store/notificationsStore";

const notice: AppNotification = {
  id: "offer-notification",
  type: "job_offer",
  title: "Job offer received",
  message: "Your offer is ready.",
  url: "/jobseeker/applications/42",
  readAt: null,
  createdAt: "2026-12-01T09:00:00Z",
};

const collection: NotificationCollection = {
  items: [notice],
  unreadCount: 1,
  pagination: { currentPage: 1, perPage: 20, lastPage: 1, total: 1 },
};

function fixture(load: () => Promise<NotificationCollection>) {
  const list = vi.fn(load);
  const store = createNotificationsStore({
    listNotifications: { execute: list },
    markNotificationAsRead: { execute: vi.fn() },
    markAllNotificationsAsRead: { execute: vi.fn() },
  });
  return { store, list };
}

it("coalesces the initial load and opening refresh, then can refresh new notifications", async () => {
  const { store, list } = fixture(async () => collection);
  await Promise.all([store.getState().loadNotifications(), store.getState().loadNotifications(true)]);
  expect(list).toHaveBeenCalledTimes(1);
  await store.getState().loadNotifications(true);
  expect(list).toHaveBeenCalledTimes(2);
  expect(store.getState().items).toEqual([notice]);
});

it("discards a delayed notification list after the session changes", async () => {
  let resolve!: (collection: NotificationCollection) => void;
  const { store, list } = fixture(() => new Promise((finish) => { resolve = finish; }));
  const oldRequest = store.getState().loadNotifications();
  store.getState().resetNotifications();
  const next = { ...collection, items: [{ ...notice, id: "other-user-notice" }] };
  list.mockResolvedValueOnce(next);
  await store.getState().loadNotifications();
  resolve(collection);
  await oldRequest;
  expect(store.getState().items).toEqual(next.items);
});
