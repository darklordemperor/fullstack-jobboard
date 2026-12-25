// Pages and API answers are never stored, because they hold private data.
const CACHE = "job-board-offline-v1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || new URL(event.request.url).pathname.startsWith("/api/")) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

// The push itself is empty, so the text is read here with this device's own sign-in.
async function newest() {
  const thai = self.navigator.language.startsWith("th");
  const fallback = {
    title: "Job Board",
    message: thai ? "คุณมีการแจ้งเตือนใหม่" : "You have a new notification.",
    url: "/dashboard/notifications",
  };
  try {
    const response = await fetch("/api/v1/notifications?perPage=1", { headers: { Accept: "application/json" } });
    return (response.ok && (await response.json()).data.items[0]) || fallback;
  } catch {
    return fallback;
  }
}

self.addEventListener("push", (event) => {
  event.waitUntil(newest().then(({ title, message, url }) => self.registration.showNotification(title, {
    body: message,
    icon: "/icons/app/icon-192.png",
    badge: "/icons/app/badge-96.png",
    tag: "job-board",
    renotify: true,
    data: { url },
  })));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/dashboard/notifications", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (!open) return self.clients.openWindow(url);
    await open.focus();
    return open.navigate(url);
  })());
});
