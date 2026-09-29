// v4 : purge les anciens caches, qui contenaient des réponses d'API (données périmées après confirmation d'e-mail, etc.).
const CACHE_NAME = "revyu-app-shell-v4";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/fortune-wheel.html", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL);
    }),
  );
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key === CACHE_NAME) return Promise.resolve();
          return caches.delete(key);
        }),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Jamais de cache pour l'API : les réponses dépendent du compte connecté et doivent toujours être fraîches.
  if (url.pathname.startsWith("/api/")) return;
  if (request.headers.has("Authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", responseClone)).catch(() => undefined);
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match("/index.html")) || Response.error();
        }),
    );
    return;
  }

  // Seuls les fichiers statiques sont mis en cache (bundles versionnés, images, polices, icônes).
  if (!isStaticAsset(url.pathname)) return;

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const networkRequest = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone)).catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || Response.error());

      return cachedResponse || networkRequest;
    }),
  );
});

function isStaticAsset(pathname) {
  return pathname.startsWith("/assets/") || /\.(?:js|css|png|jpe?g|webp|svg|gif|ico|woff2?|ttf|webmanifest)$/i.test(pathname);
}
