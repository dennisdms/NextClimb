/**
 * App-shell service worker (ticket 05). It caches the shell and static build
 * assets so an installed launch is fast and the UI opens even on a flaky
 * connection. It is deliberately NOT an offline-write layer: only GET requests
 * are ever touched, so logging an ascent (a POST server action) always goes to
 * the network and simply fails when the server is unreachable — no write queue,
 * as the ticket requires.
 */
const CACHE = "rock-shell-v2";
const SHELL = ["/", "/history", "/pyramid", "/progress", "/volume", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Never intercept writes — server actions are POST and must reach the server.
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Immutable build assets and icons: cache-first is safe and fast.
  if (
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/icons")
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Navigations and other GETs (RSC payloads, manifest): network-first so live
  // data wins when online, falling back to the cached shell when it doesn't.
  event.respondWith(networkFirst(request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await caches.match("/");
      if (shell) return shell;
    }
    throw new Error("Offline and no cached response");
  }
}
