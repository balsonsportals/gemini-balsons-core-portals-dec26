/* BALSONS Enterprise Portal — Offline-Ready Service Worker (v3.0) */
const CACHE_NAME = 'balsons-ent-v3.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './hr.html',
  './gate.html',
  './store.html',
  './balsons-ent-suite.css',
  './balsons-ent-suite.js',
  './balsons-admin-dossier.css',
  './balsons-admin-dossier.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url || '';
  // Network-first for Google Apps Script API / Drive / Sheets live calls
  if (url.includes('script.google.com') || url.includes('script.googleusercontent.com') || url.includes('googleapis.com')) {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ ok: false, offline: true }), { headers: { 'Content-Type': 'application/json' } }))
    );
    return;
  }
  // Stale-while-revalidate for same-origin portal shell
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || netFetch;
    })
  );
});
