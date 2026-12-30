/* Fa aprire il frigo anche senza internet. VERSIONE viene cambiata a ogni pubblicazione. */
const V = 'frigo-249a924782';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/core.js', 'js/data.js', 'js/icons.js', 'js/config.js', 'js/sync.js', 'js/camera.js', 'js/link.js', 'js/app.js', 'lib/qrcode.js', 'lib/zxing.js', 'lib/zxing_reader.wasm', 'img/icona-180.png', 'img/icona-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
