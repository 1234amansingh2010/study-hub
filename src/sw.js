import { precacheAndRoute } from "workbox-precaching";

// Activate a newly installed version immediately and take control of open tabs.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data?.text() || "" };
  }

  const title = payload.title_hi || payload.title_en || "STUDY HUB";
  const options = {
    body: payload.body_hi || payload.body_en || "आपके लिए नई सूचना है।",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.notification_id || "study-hub-notification",
    renotify: true,
    data: {
      url: payload.action_url || "/",
      notification_id: payload.notification_id || null
    }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
