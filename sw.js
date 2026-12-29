const CACHE_NAME = 'munmun-gacha-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// ติดตั้งและเก็บไฟล์ลงเครื่อง (เพื่อให้เปิดเล่นตอนไม่มีเน็ตได้)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// ล้างแคชเก่าทิ้งอัตโนมัติเมื่อคุณอัปเดตเวอร์ชันใหม่
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ดึงข้อมูลจากเน็ตก่อน ถ้าไม่มีเน็ตค่อยดึงจากในเครื่อง
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});