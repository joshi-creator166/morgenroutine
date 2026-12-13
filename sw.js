// Offline-Betrieb: alle App-Dateien liegen im Cache.
// Strategie "erst Cache, dann im Hintergrund aktualisieren": startet sofort, auch ohne Netz.
// Eine neue Version ist beim übernächsten Start da. Bei größeren Änderungen VERSION erhöhen.
const VERSION = 'v3';
const CACHE = `morgenroutine-${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './src/app.js',
  './src/routine.js',
  './src/config.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  // Abendroutine
  './abend/',
  './abend/index.html',
  './abend/manifest.webmanifest',
  './icons/abend-180.png',
  './icons/abend-192.png',
  './icons/abend-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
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

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const fresh = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => undefined);
      if (cached) {
        event.waitUntil(fresh);
        return cached;
      }
      return (await fresh) ?? (await cache.match('./index.html')) ?? Response.error();
    }),
  );
});
