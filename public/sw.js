/*
 * HappyBudget service worker.
 *
 * Kept deliberately tiny. It exists so the app can be installed and shows a
 * friendly page when there is no internet. It NEVER caches pages, API calls,
 * or anything with user data: budgets and login sessions always come fresh
 * from the network. The only cached files are the static offline page and icon.
 *
 * Bump CACHE_NAME when offline.html or the icon changes.
 */
const CACHE_NAME = "hb-offline-v1";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Remove caches from older versions of this file.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { pathname, origin } = new URL(event.request.url);

  // The offline page's own icon, so it still shows without internet.
  if (origin === self.location.origin && PRECACHE.includes(pathname) && event.request.mode !== "navigate") {
    event.respondWith(caches.match(event.request).then((cached) => cached ?? fetch(event.request)));
    return;
  }

  // Only page loads get special handling; everything else goes straight to the network as usual.
  if (event.request.mode !== "navigate") return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(OFFLINE_URL);
      return cached ?? Response.error();
    }),
  );
});
