// MatchDay service worker: enables "Install app". It does not cache pages,
// so users always see live availability and bookings.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
