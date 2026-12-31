'use strict';
const PREFIX = 'film-ledger-preview-static-';
const CACHE = PREFIX + 'basher-1.3-20261231-interface';
const CORE = ['./', './index.html', './styles.css?v=130-interface', './tyche-wordmark.css', './cloud.js', './app.js?v=130-interface', './manifest.webmanifest',
  './imperial-cinema.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'];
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
  const entry = url.pathname === scope.pathname || url.pathname === new URL('./index.html', scope).pathname;
  // Refresh the welcome/app document on normal online navigations. Never persist
  // a navigation or its query parameters; cached static index is offline fallback only.
  if (event.request.mode === 'navigate' && entry) {
    event.respondWith((async () => {
      try { const response = await fetch(event.request, {cache: 'no-cache'}); if (response.ok) return response; }
      catch (_) {}
      const cache = await caches.open(CACHE);
      return (await cache.match(new URL('./index.html', scope).href)) || fetch(event.request);
    })());
    return;
  }
  if (coreURLs.includes(url.href)) event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(event.request);
    return cached || fetch(event.request);
  }));
});
