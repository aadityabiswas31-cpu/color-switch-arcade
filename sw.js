// Color Switch Arcade Service Worker (Network-First Strategy)
// Cached old versions can NEVER block updates.
const CACHE_NAME = 'csa-cache-v1';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './levels.js',
  './manifest.json',
  './vendor/react.production.min.js',
  './vendor/react-dom.production.min.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Only handle http / https requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Network-First strategy:
  // 1. Fetch from network first to always receive the freshest assets.
  // 2. On network success, asynchronously update the cache.
  // 3. On network failure (offline), fall back to the cache.
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone);
          }).catch(() => {});
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});

