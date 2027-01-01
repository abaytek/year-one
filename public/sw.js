// Year One Service Worker — fast app-shell, immutable static chunk, and resilient navigation caching
const SHELL_CACHE = "year-one-shell-v2";
const STATIC_CACHE = "year-one-static-v2";
const NAV_CACHE = "year-one-nav-v2";
const ACTIVE_CACHES = new Set([SHELL_CACHE, STATIC_CACHE, NAV_CACHE]);
const NAV_TIMEOUT_MS = 4000;

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const NO_CACHE_PREFIXES = [
  "/api/",
  "/_next/data/",
  "/auth/",
  "/reset-password",
  "/verify-email",
  "/admin",
];

function shouldBypass(pathname) {
  return NO_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    fetch(request, { signal: controller.signal }).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (event.data && event.data.type === "CLEAR_NAV_CACHE") {
    event.waitUntil(caches.delete(NAV_CACHE));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Only handle same-origin requests; never cache Supabase/Auth/API/Admin traffic
  if (url.origin !== self.location.origin) return;
  if (shouldBypass(url.pathname)) return;

  // 1. Cache-first for content-hashed immutable Next.js static bundles (JS/CSS/fonts/media)
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.ok && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          });
        })
      )
    );
    return;
  }

  // 2. Stale-while-revalidate for brand icons, manifest, and static public images
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname === "/favicon.svg" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response && response.ok && response.status === 200) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  // 3. Network-first with 4s timeout for HTML navigations so flaky mobile/PWA links never hang forever
  if (request.mode === "navigate") {
    event.respondWith(
      fetchWithTimeout(request, NAV_TIMEOUT_MS)
        .then((response) => {
          if (response && response.ok && response.status === 200) {
            const copy = response.clone();
            caches.open(NAV_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.open(NAV_CACHE).then((cache) =>
            cache.match(request).then((exact) => {
              if (exact) return exact;
              return cache.match("/dashboard").then((fallback) => fallback || Response.error());
            })
          )
        )
    );
  }
});
