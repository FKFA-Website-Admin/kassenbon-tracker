const CACHE = 'bon-reader-shell-v2';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/logo.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Only cache the app shell (same-origin GETs). The Worker API lives on a different
// origin and is never intercepted here — receipts/analytics always go over the network.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // The app document itself changes on every deploy, so it's network-first: always try to
  // fetch the current version, and only fall back to the cached copy when truly offline.
  // (Stale-while-revalidate here would keep showing last time's cached HTML immediately and
  // only pick up a new version on the *next* open — fine for icons/manifest, which barely
  // change, but confusing for the page that actually changes.)
  const isAppDocument = event.request.mode === 'navigate' || url.pathname.endsWith('/index.html');
  if (isAppDocument) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
