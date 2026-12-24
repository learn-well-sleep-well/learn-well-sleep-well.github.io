// よく眠り、よく学べ。(Sleep Well, Learn Well.) — offline support. Change VERSION whenever files change, so phones pick up the update.
// The cache holds only the app's own files. Records, favorites and settings are in localStorage and are never touched here.
const VERSION = 'learnwell-2026-12-24-13';
const FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/core.js',
  'js/store.js',
  'js/charts.js',
  'js/study.js',
  'js/cheer.js',
  'data/quotes.json',
  'data/night.json',
  'data/study.json',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'images/photo-sunrise.jpg',
  'images/photo-earthrise.jpg',
  'images/photo-saturn.jpg',
  'images/photo-saturn-eclipse.jpg',
  'images/photo-pillars.jpg',
  'images/photo-cosmic-cliffs.jpg',
  'images/photo-m87.jpg',
  'images/photo-jupiter.jpg',
  'images/photo-hudf.jpg',
  'images/photo-aurora.jpg',
  'images/photo-andromeda.jpg',
  'images/photo-crew1-launch.jpg',
  'images/rocket-falcon-heavy.webp',
  'images/rocket-dscovr.webp',
  'images/rocket-crs11.webp',
  'images/rocket-b1029.webp',
  'images/rocket-droneship.webp',
  'images/plate-zeta.svg',
  'images/plate-lorenz.svg',
  'images/plate-benzene.svg',
  'images/plate-mandelbrot.jpg',
  'images/plate-buddhabrot.jpg',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never mixes in older files.
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // Only this app's own old caches ("learnwell-…", and "sapere-…" from before the app was renamed):
      // other apps on the same site keep theirs.
      .then((keys) => Promise.all(keys.filter((k) => /^(learnwell|sapere)-/.test(k) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Data files: network first (so corrections to quotes arrive), cache as fallback.
// Everything else: cache first.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/')) {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const copy = r.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
          return r;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
