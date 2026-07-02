// sw.js — Aru's Study Companion service worker
// Caches the app shell for offline use. Never caches calls to the Apps Script backend.

const CACHE_NAME = "aru-study-v1";
const APP_SHELL = [
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data.js",
  "./manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache requests to the Apps Script backend — always go to the network,
  // and let the client-side code handle offline queuing/retry on failure.
  if (
    url.hostname.includes("script.google.com") ||
    url.hostname.includes("script.googleusercontent.com")
  ) {
    event.respondWith(fetch(request).catch(() => Promise.reject("offline")));
    return;
  }

  // Only handle same-origin GET requests for app-shell assets.
  if (request.method !== "GET" || url.origin !== location.origin) {
    return;
  }

  // Navigation requests (loading the app itself): try network first for freshness,
  // fall back to the cached app shell when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, response.clone()));
          return response;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  // Static assets: cache-first, falling back to network, then updating the cache.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, response.clone()));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"));
    }),
  );
});
