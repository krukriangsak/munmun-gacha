const CACHE_NAME = 'munmun-gacha-v4-complete';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/vip-features.css',
  './css/community.css',
  './js/themes.js',
  './js/physics.js',
  './js/vip-features.js',
  './js/community.js',
  './js/app.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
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
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});