/* StockPilot Service Worker
 *
 * Modes (chosen at registration time via the script URL):
 *   /sw.js          → production: full offline shell (stale-while-revalidate assets,
 *                     network-first navigations with offline fallback).
 *   /sw.js?dev=1    → development: the fetch handler stays registered (so PWA
 *                     installability is testable) but NEVER serves cached HTML
 *                     or JS. Serving stale code from the cache while the dev
 *                     server recompiles produces server/client module trees that
 *                     differ → React hydration mismatches (e.g. Radix useId /
 *                     aria-controls drift). Immutable icons are still cached.
 */
const CACHE = "stockpilot-v10";
const IS_DEV = new URLSearchParams(self.location.search).has("dev");

const CORE = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  if (IS_DEV) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The page asks us to drop everything (dev reloads / version bumps).
self.addEventListener("message", (event) => {
  if (event.data?.type === "PURGE_NEXT") {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const cache = await caches.open(CACHE);
    cache.put(req, res.clone());
  }
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API

  // Immutable icons: safe to cache in both modes.
  if (url.pathname.startsWith("/icons/") || /\.(png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  if (IS_DEV) {
    // Everything else (HTML, JS, CSS, RSC payloads): network only in dev.
    // A failed request beats a silently stale one — no hydration skew.
    return;
  }

  // ── Production mode ────────────────────────────────────────────────

  // App chunks: stale-while-revalidate (content-hashed and immutable in prod).
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(req));
    return;
  }

  // Navigations: network-first; offline fallback to the cached app shell.
  // The shell is identical for "/" and "/?tab=…" (tabs are client state),
  // so caching it under "/" is correct — but only for the root path.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && new URL(res.url || req.url).pathname === "/") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/"))
    );
  }
});
