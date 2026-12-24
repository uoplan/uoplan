// @ts-check
/// <reference lib="webworker" />
/** Shows the notifications people asked for. It keeps no pages offline. */

const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));

// The old site's worker is replaced at once, together with what it had stored.
worker.addEventListener("install", () => void worker.skipWaiting());
worker.addEventListener("activate", (event) => {
  const clear = async () => {
    for (const name of await caches.keys()) await caches.delete(name);
  };
  event.waitUntil(clear());
});

worker.addEventListener("push", (event) => {
  if (!event.data) return;
  /** @type {{ title: string, body: string, url: string }} */
  const { title, body, url } = event.data.json();
  const options = { body, icon: "/apple-touch-icon.png", data: { url } };
  event.waitUntil(worker.registration.showNotification(title, options));
});

worker.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(worker.clients.openWindow(event.notification.data.url));
});
