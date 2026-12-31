'use strict';
const PREFIX = 'film-ledger-preview-static-';
const CACHE = PREFIX + 'basher-1.2.2-20261230-2-reel';
const CORE = ['./', './index.html', './styles.css', './tyche-wordmark.css', './cloud.js', './app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'];
const scope = new URL(self.registration.scope);
const coreURLs = CORE.map(path => new URL(path, scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(coreURLs.map(url => new Request(url, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const entry = url.href === scope.href || url.href === new URL('./index.html', scope).href;
  if (event.request.mode === 'navigate' && entry) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const cached = await cache.match(new URL('./index.html', scope).href);
      return cached || fetch(event.request);
    }));
    return;
  }
  if (coreURLs.includes(url.href)) event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(event.request);
    return cached || fetch(event.request);
  }));
});
