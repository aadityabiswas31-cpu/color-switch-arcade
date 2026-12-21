// Color Switch Arcade Service Worker (Network-First Strategy)
// Cached old versions can NEVER block updates.
const CACHE_NAME = 'csa-cache-v6';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './levels.js',
  './manifest.json',
  './vendor/react.production.min.js',
  './vendor/react-dom.production.min.js',
  './assets/shield-barrier.png',
  './assets/fonts/outfit-latin-wght-normal.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon-180.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        PRECACHE_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
      );
    }).catch(() => {})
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

  // Network-First strategy with 3.5s cache-fallback timeout
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    const cached = cache ? await cache.match(event.request, { ignoreSearch: true }) : null;

    const netPromise = fetch(event.request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200 && cache) {
        cache.put(event.request, networkResponse.clone()).catch(() => {});
      }
      return networkResponse;
    });
    event.waitUntil(netPromise.catch(() => {}));

    if (cached) {
      let timerId;
      const timeoutPromise = new Promise((resolve) => {
        timerId = setTimeout(() => resolve(cached), 3500);
      });
      try {
        const res = await Promise.race([netPromise, timeoutPromise]);
        clearTimeout(timerId);
        return res;
      } catch (e) {
        clearTimeout(timerId);
        return cached;
      }
    }

    try {
      return await netPromise;
    } catch (e) {
      if (event.request.mode === 'navigate' && cache) {
        const fallback = await cache.match('./index.html', { ignoreSearch: true });
        if (fallback) return fallback;
      }
      return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    }
  })());
});

