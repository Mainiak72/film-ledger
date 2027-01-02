'use strict';
// Isolate each installed app, even if several paths share one origin.
const scope = new URL(self.registration.scope);
const PREFIX = 'film-ledger-preview-static-';
const SCOPE_PREFIX = PREFIX + encodeURIComponent(scope.pathname) + ':';
const CACHE = SCOPE_PREFIX + 'premium-12';
const CORE = [
  './index.html', './styles.css?v=premium-12', './tyche-wordmark.css?v=210-final',
  './cloud.js?v=210-final', './lines.css?v=basher-final-1',
  './honores.css?v=premium-10',
  './orbis.css?v=premium-2',
  './honores-engine.js?v=premium-6',
  './honores-art.js?v=premium-6',
  './orbis.js?v=premium-6',
  './honores.js?v=premium-10',
  './app.js?v=premium-12', './manifest.webmanifest',
  './imperial-cinema.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
  './honors/agrippa.webp',
  './honors/atlas.webp',
  './honors/premium.webp',
  './honors/arcana.webp',
  './honors/augustus.webp',
  './honors/aurelius.webp',
  './honors/caesar.webp',
  './honors/centurion.webp',
  './honors/cicero.webp',
  './honors/genera-caesar.webp',
  './honors/gladiator.webp',
  './honors/hadrian.webp',
  './honors/imperator.webp',
  './honors/laurel.webp',
  './honors/livia.webp',
  './honors/scipio.webp'
];
const coreURLs = new Set(CORE.map(path => new URL(path, scope).href));
const indexURL = new URL('./index.html', scope);
self.addEventListener('install', event => {
  // Fetch only known public app-shell resources, never personalized pages.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const requests = Array.from(coreURLs, url => new Request(url, {
      cache:'reload', credentials:'omit', redirect:'error'
    }));
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(async key => {
      if (key === CACHE || !key.startsWith(PREFIX)) return;
      if (key.startsWith(SCOPE_PREFIX)) {
        await caches.delete(key);
        return;
      }
      // Only retire a legacy unscoped Film Ledger cache if it belongs
      // exclusively to this directory. Leave other installed copies alone.
      if (key.slice(PREFIX.length).includes(':')) return;
      const entries = await (await caches.open(key)).keys();
      if (entries.some(req => req.url === indexURL.href) &&
          entries.every(req => new URL('.', req.url).href === scope.href ||
            new URL('.', req.url).href === new URL('./icons/', scope).href))
        await caches.delete(key);
    }));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (req.mode === 'navigate') {
    if (url.pathname !== scope.pathname && url.pathname !== indexURL.pathname) return;
    // Try the current deployment before falling back to the fixed, clean HTML.
    // Never store navigation URLs (which can contain parameters) or their responses.
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(req, {cache:'no-cache'});
        if (response.ok || response.status < 500) return response;
      } catch (_) {}
      return await caches.match(indexURL.href, {cacheName:CACHE}) || response || Response.error();
    })());
    return;
  }
  if (coreURLs.has(url.href))
    event.respondWith(caches.match(req, {cacheName:CACHE}).then(cached => cached || fetch(req)));
});
