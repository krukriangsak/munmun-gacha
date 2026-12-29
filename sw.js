const CACHE_NAME = 'munmun-gacha-v3';
const ASSETS = [
  './',
  './index.html',
  './logo.svg',
  './manifest.json',
  './css/style.css',
  './js/themes.js',
  './js/physics.js',
  './js/firebase.js',
  './js/app.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});