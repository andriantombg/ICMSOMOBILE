// Service worker: menyimpan aplikasi di HP agar bisa dibuka tanpa sinyal
const CACHE = 'so-offline-v1';
const CDN = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js'
];
const PAGE = new URL('index.html', self.location).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(PAGE, { cache: 'reload' }));
    await Promise.all(CDN.map(async url => {
      const res = await fetch(url, { mode: 'no-cors' });
      await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return; // kiriman data ke Apps Script tidak disentuh

  // Library: pakai simpanan HP dulu
  if (CDN.includes(req.url)) {
    event.respondWith(caches.match(req.url).then(hit => hit || fetch(req)));
    return;
  }

  // Halaman: coba versi terbaru maksimal 4 detik, jika gagal pakai simpanan HP
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch(req.url, { cache: 'no-store', signal: ctrl.signal });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const path = new URL(req.url).pathname;
        if (path === new URL(PAGE).pathname || path === new URL('./', PAGE).pathname) {
          await cache.put(PAGE, res.clone());
        }
        return res;
      } catch (e) {
        return (await cache.match(PAGE)) || Response.error();
      } finally {
        clearTimeout(timer);
      }
    })());
  }
});
