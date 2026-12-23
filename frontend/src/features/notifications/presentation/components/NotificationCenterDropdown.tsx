"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { JobBoardIcon } from "@/components/ui/JobBoardIcon";
import type { AppNotification } from "@/features/notifications/domain/entities/Notification";
import { useNotificationsStore } from "@/features/notifications/presentation/store/notificationsStore";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";

export function NotificationCenterDropdown({ sharedWorkspace = false }: { sharedWorkspace?: boolean }) {
  const t = useJobBoardText();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    items,
    unreadCount,
    status,
    loadNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotificationsStore();

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!notification.readAt) {
      await markAsRead(notification.id);
    }
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="inline-block text-left sm:relative">
      <button
        type="button"
        id="notification-bell-btn"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : t("Notifications")
        }
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => {
          if (!isOpen) void loadNotifications(true);
          setIsOpen(!isOpen);
        }}
        className="relative inline-flex items-center justify-center rounded-md p-2 text-slate-300 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <JobBoardIcon name="bell" className="size-5" />
        {unreadCount > 0 && (
          <span
            data-testid="unread-notification-badge"
            className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-slate-950 ring-2 ring-slate-950"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={t("Notification center")}
          className="absolute inset-x-4 top-full z-50 mt-2 rounded-xl border border-slate-800 bg-slate-900 shadow-2xl ring-1 ring-black/5 focus:outline-none animate-in fade-in zoom-in-95 duration-100 sm:inset-x-auto sm:right-0 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white">{t("Notifications")}</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-400">
                  {unreadCount} {t("new")}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead()}
                className="text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
              >
                {t("Mark all as read")}
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/60">
            {status === "loading" && items.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                {t("Loading notifications…")}
              </div>
            ) : status === "error" && items.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-300">
                <p role="alert">{t("Notifications could not be loaded.")}</p>
                <button type="button" onClick={() => void loadNotifications(true)} className="mt-2 font-medium text-emerald-400 underline">{t("Try again")}</button>
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                {t("No notifications yet.")}
              </div>
            ) : (
              <ul className="divide-y divide-slate-800/60" role="list">
                {items.map((notification) => {
                  const isUnread = !notification.readAt;
                  const personalWorkspaceUrl = sharedWorkspace && notification.url?.startsWith("/employer/") && !notification.url.startsWith("/employer/messages/")
                    ? notification.url
                    : null;
                  return (
                    <li
                      key={notification.id}
                      className={`relative flex flex-col gap-1 p-3.5 transition hover:bg-slate-800/50 ${
                        isUnread ? "bg-slate-800/20" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {isUnread && (
                            <span
                              className="size-2 rounded-full bg-emerald-400 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`text-xs font-semibold ${
                              isUnread ? "text-emerald-300" : "text-slate-300"
                            }`}
                          >
                            {notification.title}
                          </span>
                        </div>
                        <time
                          dateTime={notification.createdAt}
                          className="shrink-0 text-[10px] text-slate-400"
                        >
                          {new Date(notification.createdAt).toLocaleDateString(
                            undefined,
                            {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </time>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {notification.message}
                      </p>

                      <div className="mt-1 flex items-center justify-between text-xs">
                        {notification.url ? (
                          <Link
                            href={notification.url}
                            onClick={() => { if (!personalWorkspaceUrl) void handleNotificationClick(notification); }}
                            onNavigate={(event) => {
                              if (!personalWorkspaceUrl || !selectRecruitingWorkspace(null)) return;
                              event.preventDefault();
                              void handleNotificationClick(notification).finally(() => {
                                window.location.assign(personalWorkspaceUrl);
                              });
                            }}
                            className="font-medium text-emerald-400 hover:text-emerald-300 hover:underline"
                          >
                            {personalWorkspaceUrl ? t("View in my workspace →") : t("View details →")}
                          </Link>
                        ) : (
                          <span />
                        )}

                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => markAsRead(notification.id)}
                            className="text-[11px] text-slate-400 hover:text-slate-200"
                          >
                            {t("Mark read")}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link href="/dashboard/notifications" onClick={() => setIsOpen(false)} className="block border-t border-slate-800 px-4 py-3 text-sm font-semibold text-emerald-400 hover:underline">
            {t("View all notifications")}
          </Link>
        </div>
      )}
    </div>
  );
}
