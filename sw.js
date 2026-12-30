/* Fa aprire il frigo anche senza internet. VERSIONE viene cambiata a ogni pubblicazione. */
const V = 'frigo-150667f2c9';
/* Le foto dei prodotti restano anche tra una versione e l'altra. */
const FOTO = 'frigo-foto', QUANTE = 300;
const SITI = /^(images\.open(food|beauty|products|petfood)facts\.org|(upload|thumb)\.wikimedia\.org)$/;
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/core.js', 'js/data.js', 'js/icons.js', 'js/foto.js', 'js/config.js', 'js/sync.js', 'js/camera.js', 'js/link.js', 'js/app.js', 'lib/qrcode.js', 'lib/zxing.js', 'lib/zxing_reader.wasm', 'img/icona-180.png', 'img/icona-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.indexOf('frigo-') === 0 && k !== V && k !== FOTO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const riduci = c => c.keys().then(l => Promise.all(l.slice(0, Math.max(0, l.length - QUANTE)).map(k => c.delete(k))));
self.addEventListener('fetch', e => {
  // Solo richieste CORS: di quelle opache non si sa se sono riuscite e occupano molto più spazio.
  if (e.request.method === 'GET' && e.request.mode === 'cors' && SITI.test(new URL(e.request.url).hostname)) {
    e.respondWith(caches.open(FOTO).then(c => c.match(e.request.url).then(r => r || fetch(e.request).then(n => {
      if (n.ok) { const copia = n.clone(); e.waitUntil(c.put(e.request.url, copia).then(() => riduci(c)).catch(() => 0)); }
      return n;
    }))));
    return;
  }
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
