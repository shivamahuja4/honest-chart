// Retired service worker. The site is a plain website for now (no app install, no offline page).
// Browsers that registered the old worker fetch this file on their next visit; it clears its caches and
// unregisters itself, so nothing of the old worker stays behind.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister()),
  );
});
