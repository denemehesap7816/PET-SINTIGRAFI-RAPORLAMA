const cacheName = 'pet-library-v6';
const files = [
  './', './index.html', './app.js?v=6', './library.js?v=4', './pitfalls.js?v=6',
  './style.css?v=6', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './rehber.html', './guide.css?v=6', './guide-data.js?v=6', './guide-index.js?v=6',
  './guide-page.js?v=6', './rehber-kaynak.pdf', './rehber-sema-7.webp', './rehber-sema-25.webp',
  './rehber-sema-26.webp', './rehber-sema-31.webp', './rehber-sema-35.webp'
];
const guidePath = new URL('./rehber.html', self.registration.scope).pathname;
self.addEventListener('install', event => {
  const requests = files.map(file => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll(requests))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('pet-library-') && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    const fallback = new URL(event.request.url).pathname === guidePath ? './rehber.html' : './';
    event.respondWith(fetch(event.request).catch(() => caches.match(fallback)));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
