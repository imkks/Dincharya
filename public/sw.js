/* Dincharya service worker — offline shell, no data leaves the device.
   App data lives in localStorage, never in the SW cache. */
const CACHE = 'dincharya-shell-v1';
const BASE = self.registration.scope;
const SHELL = ['', 'index.html', 'manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png']
  .map((p) => new URL(p, BASE).toString());

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Network-first for pages so updates land; offline falls back to shell.
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(new URL('index.html', BASE).toString(), copy));
          return res;
        })
        .catch(() => caches.match(new URL('index.html', BASE).toString())),
    );
    return;
  }
  // Cache-first for hashed assets/icons; fill cache on first fetch.
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy));
      }
      return res;
    })),
  );
});
