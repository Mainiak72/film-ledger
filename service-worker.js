const CACHE_NAME = 'film-ledger-v7.32';
const urlsToCache = [
  './',
  './index.html',
  './styles.css?v=7260',
  './app.js?v=7320',
  './manifest.json',
  './film-ledger-title.png?v=614',
  './icon-192-v731.png',
  './icon-512-v731.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  );
});