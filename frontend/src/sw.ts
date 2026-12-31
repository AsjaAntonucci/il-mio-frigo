/**
 * Fa aprire l'app senza rete. Conserva solo le schermate, mai i dati del frigo.
 * Pubblicato come sw.js, lo stesso indirizzo della 3.1: solo così i telefoni che l'hanno installata passano a questa.
 * Lo compila sw-build.ts, che ci scrive queste due costanti. Niente import: deve restare un file solo.
 */
declare const self: ServiceWorkerGlobalScope
declare const VERSIONE: string
declare const DA_CONSERVARE: readonly string[]

const NOSTRE = 'casa4-', MIA = NOSTRE + VERSIONE
const RADICE = new URL('./', self.location.href)

async function installa() {
  // La 3.1 e il suo segnaposto non sanno dire "passa": se c'erano loro si passa subito. Lo dice l'ultima memoria nata prima di questa.
  const ultima = (await caches.keys()).filter((n) => n !== 'frigo-foto' && n !== MIA).at(-1)
  // Con la versione in fondo: per qualche minuto dopo una pubblicazione la rete di distribuzione può dare ancora il file di prima.
  const file = await Promise.all(DA_CONSERVARE.map(async (nome) => {
    const { href } = new URL(nome, RADICE), risposta = await fetch(`${href}?${VERSIONE}`, { cache: 'reload' })
    if (!risposta.ok || risposta.redirected) throw new Error(`Non riesco a scaricare ${nome}`)
    return { nome, href, risposta }
  }))
  // Subito dopo una pubblicazione può arrivare ancora la pagina di prima: chiederebbe file che qui non ci sono.
  const pagina = await file.find((f) => f.nome === './')?.risposta.clone().text() ?? ''
  for (const [, citato = ''] of pagina.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const { href } = new URL(citato, RADICE)
    if (href.startsWith(RADICE.href) && !file.some((f) => f.href === href)) throw new Error(`La pagina non è di questa versione: ${citato}`)
  }
  try {
    const memoria = await caches.open(MIA)
    // Una risposta ricorda l'indirizzo da cui viene. Con la versione in fondo Firefox a volte resta fermo ad aspettare il foglio di stile: si conserva senza.
    await Promise.all(file.map((f) => memoria.put(f.href, new Response(f.risposta.body, { headers: f.risposta.headers }))))
  } catch (e) {
    await caches.delete(MIA)
    throw e
  }
  if (!ultima?.startsWith(NOSTRE)) await self.skipWaiting()
}

/** Resta anche la versione di prima: un'altra scheda può essere ancora aperta lì e chiederne un pezzo. Le memorie "frigo-" sono della 3.1. */
async function pulisci() {
  const altre = (await caches.keys()).filter((n) => n.startsWith(NOSTRE) && n !== MIA)
  await Promise.all(altre.slice(0, -1).map((n) => caches.delete(n)))
}

const pagina = async (richiesta: Request) => (await caches.match(RADICE.href, { cacheName: MIA, ignoreVary: true })) ?? fetch(richiesta)

async function file(e: FetchEvent, dove: string) {
  // Le altre memorie servono a una pagina aperta prima dell'aggiornamento: i suoi file sul sito non ci sono più.
  const conservato = (await caches.match(e.request, { cacheName: MIA, ignoreVary: true })) ?? (await caches.match(e.request, { ignoreVary: true }))
  if (conservato) return conservato
  const risposta = await fetch(e.request)
  if (risposta.ok && dove.startsWith('assets/')) {
    const copia = risposta.clone()
    e.waitUntil(caches.open(MIA).then((m) => m.put(e.request, copia)).catch(() => { /* Memoria piena: la prossima volta si riscarica. */ }))
  }
  return risposta
}

self.addEventListener('install', (e) => { e.waitUntil(installa()) })
self.addEventListener('activate', (e) => { e.waitUntil(pulisci()) })
self.addEventListener('message', (e) => { if (e.data === 'passa') void self.skipWaiting() })
self.addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request, { origin, pathname } = new URL(url)
  if (method !== 'GET' || origin !== RADICE.origin || !pathname.startsWith(RADICE.pathname)) return
  const dove = pathname.slice(RADICE.pathname.length)
  // In v3/ c'è la 3.1, con il suo sw.js.
  if (dove.startsWith('v3/')) return
  if (mode !== 'navigate') e.respondWith(file(e, dove))
  else if (dove === '' || dove === 'index.html') e.respondWith(pagina(e.request))
})
