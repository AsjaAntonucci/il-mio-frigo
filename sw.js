/* Prende il posto della memoria della 3.1 all'indirizzo principale, così chi l'aveva installata riceve la 4.0.
   Non conserva e non cancella niente: le memorie "frigo-" servono ancora alla 3.1 in v3/. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
