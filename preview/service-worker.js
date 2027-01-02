'use strict';
// Isolate each installed app, even if several paths share one origin.
const scope = new URL(self.registration.scope);
const PREFIX = 'film-ledger-preview-static-';
const SCOPE_PREFIX = PREFIX + encodeURIComponent(scope.pathname) + ':';
const CACHE = SCOPE_PREFIX + 'ulysses-monthly';
const CORE = [
  './index.html', './styles.css?v=ulysses-monthly', './tyche-wordmark.css?v=210-final',
  './cloud.js?v=210-final', './lines.css?v=forum-1',
  './honores.css?v=forum-1',
  './orbis.css?v=forum-1',
  './honores-engine.js?v=forum-2',
  './honores-art.js?v=ulysses-alpha-rim',
  './orbis.js?v=ulysses-alpha-rim',
  './honores.js?v=ulysses-rivals',
  './honors/forum.png',
  './local-cache.js?v=forum-1',
  './sync-engine.js?v=forum-2',
  './forum-qr.js?v=forum-1',
  './voyage.js?v=ulysses-monthly',
  './standards.js?v=ulysses-rivals',
  './family.js?v=ulysses-rivals',
  './legion-chat.js?v=ulysses-rivals',
  './club.js?v=ulysses-alpha',
  './campaign.js?v=ulysses-monthly',
  './forum.js?v=ulysses-war-score',
  './voyage.css?v=ulysses-alpha',
  './family.css?v=ulysses-alpha',
  './legion-chat.css?v=ulysses-alpha',
  './club.css?v=ulysses-alpha',
  './campaign.css?v=ulysses-war-score',
  './standards.css?v=ulysses-rivals',
  './forum.css?v=ulysses-standings',
  './names.css?v=ulysses-monthly',
  './app.js?v=ulysses-monthly', './manifest.webmanifest',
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

self.addEventListener('message',event=>{
  if(event.data?.type!=='honores-unread'||!Number.isInteger(event.data.count)||event.data.count<1)return;
  event.waitUntil(self.registration.showNotification('Film Ledger · Honores',{
    body:event.data.count===1?'A new honor awaits.':'New honors await in your achievement history.',
    icon:'./icons/icon-192.png',tag:'film-ledger-honores'
  }).catch(()=>{}));
});
self.addEventListener('notificationclick',event=>{
  if(event.notification.tag!=='film-ledger-honores')return;
  event.notification.close();
  event.waitUntil((async()=>{
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=clients.find(c=>c.url.startsWith(scope.href));
    if(client)await client.focus();else await self.clients.openWindow(scope.href);
  })());
});
