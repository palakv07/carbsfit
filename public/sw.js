/* CarbsFit Service Worker — safe, privacy-first caching for TanStack Start + Vercel.
 *
 * CACHES:
 *   - Public app shell offline fallback (/offline.html)
 *   - Manifest and public app icons (/manifest.webmanifest, /icons/*)
 *   - Immutable hashed static assets (/assets/*)
 *   - Curated public meal category images (/images/meals/*)
 *   - Public Google Fonts stylesheets/woff2 files
 *
 * NEVER CACHES:
 *   - Supabase Auth, REST, Storage, or Realtime requests (*.supabase.co)
 *   - Server API or TanStack Start server functions (/api/*, /_serverFn/*)
 *   - Authenticated HTML pages (network-first with /offline.html fallback)
 *   - Non-GET requests or private user images/data
 */

const CACHE_VERSION = "carbsfit-static-v1";
const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isPrivateOrDynamic(url) {
  const host = url.hostname.toLowerCase();
  const path = url.pathname;

  // Never cache Supabase traffic or private backend APIs/RPCs.
  if (host.endsWith(".supabase.co") || host.endsWith(".supabase.in")) return true;
  if (path.startsWith("/api/") || path.startsWith("/_serverFn")) return true;
  if (path.startsWith("/.well-known/")) return true;
  if (path.startsWith("/auth/")) return true;
  if (path === "/sw.js") return true;

  return false;
}

function isCacheableStaticAsset(url) {
  const sameOrigin = url.origin === self.location.origin;
  const host = url.hostname.toLowerCase();

  if (sameOrigin) {
    if (url.pathname.startsWith("/assets/")) return true;
    if (url.pathname.startsWith("/icons/")) return true;
    if (url.pathname.startsWith("/images/meals/")) return true;
    if (url.pathname === "/manifest.webmanifest") return true;
    if (url.pathname === "/offline.html") return true;
  }

  // Public web fonts only
  if (host === "fonts.googleapis.com" || host === "fonts.gstatic.com") {
    return true;
  }

  return false;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.status === 200 && (response.type === "basic" || response.type === "cors")) {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    // Revalidate in the background without blocking rendering.
    networkPromise.catch(() => undefined);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (isPrivateOrDynamic(url)) return;

  // Navigation requests: always try network first so auth state & SSR stay fresh.
  // Never store authenticated HTML in Cache Storage.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_VERSION);
        const fallback = await cache.match("/offline.html");
        return fallback || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
      }),
    );
    return;
  }

  if (isCacheableStaticAsset(url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
