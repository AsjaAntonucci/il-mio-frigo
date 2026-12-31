import { runInNewContext } from 'node:vm'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { compila } from '../sw-build.ts'

const SITO = 'https://casa.example/il-mio-frigo/'
const FILE = ['./', 'assets/index-a.css', 'assets/index-a.js', 'avvio.js', 'manifest.webmanifest']
const PAGINA = '<link href="https://altrove.example/x.css"><script src="/il-mio-frigo/avvio.js"></script><script src="/il-mio-frigo/assets/index-a.js"></script><link href="/il-mio-frigo/assets/index-a.css">'

type Chiesto = string | { url: string }
interface Evento { request: { url: string; method: string; mode: string }; data: unknown; risposta?: Promise<Response>; attese: Promise<unknown>[]; respondWith: (r: Promise<Response>) => void; waitUntil: (p: Promise<unknown>) => void }
const chiesto = (r: Chiesto) => (typeof r === 'string' ? r : r.url)
const indirizzo = (r: Chiesto) => chiesto(r).replace('?nuova', '')

/** Le memorie del browser: come quelle vere ricordano l'ordine in cui sono nate. */
function memorie() {
  const tutte = new Map<string, Map<string, Response>>()
  const apri = (n: string) => { const m = tutte.get(n) ?? new Map<string, Response>(); tutte.set(n, m); return m }
  return {
    tutte, apri,
    caches: {
      keys: () => Promise.resolve([...tutte.keys()]),
      delete: (n: string) => Promise.resolve(tutte.delete(n)),
      open: (n: string) => { const m = apri(n); return Promise.resolve({ put: (r: Chiesto, v: Response) => { m.set(indirizzo(r), v); return Promise.resolve() } }) },
      match: (r: Chiesto, { cacheName }: { cacheName?: string } = {}) =>
        Promise.resolve([...tutte].filter(([n]) => !cacheName || n === cacheName).map(([, m]) => m.get(indirizzo(r))).find(Boolean)?.clone()),
    },
  }
}

let codice: string
beforeAll(async () => { codice = await compila('nuova', FILE) })

let m: ReturnType<typeof memorie>
let rete: ReturnType<typeof vi.fn<(r: Chiesto, o?: { cache?: string }) => Promise<Response>>>
const salta = vi.fn(() => Promise.resolve())
let invia: (tipo: string, dati?: Partial<Evento['request']> & { data?: unknown }) => Evento

beforeEach(() => {
  salta.mockClear()
  m = memorie()
  rete = vi.fn((r) => Promise.resolve(Object.defineProperty(new Response(indirizzo(r) === SITO ? PAGINA : `rete ${indirizzo(r).replace(SITO, '')}`), 'url', { value: chiesto(r) })))
  const ascolti = new Map<string, (e: Evento) => void>()
  // Senza clients: usarlo, per esempio per ricaricare le pagine aperte, qui farebbe un errore.
  const self = { location: new URL(`${SITO}sw.js`), skipWaiting: salta, addEventListener: (t: string, f: (e: Evento) => void) => { ascolti.set(t, f) } }
  runInNewContext(codice, { self, caches: m.caches, fetch: rete, URL, Response })
  invia = (tipo, { data, ...r } = {}) => {
    const e: Evento = { request: { url: SITO, method: 'GET', mode: 'cors', ...r }, data, attese: [], respondWith: (x) => { e.risposta = x }, waitUntil: (p) => { e.attese.push(p) } }
    ascolti.get(tipo)?.(e)
    return e
  }
})
const installa = () => Promise.all(invia('install').attese)
const attiva = () => Promise.all(invia('activate').attese)
const chiedi = async (percorso: string, r: Partial<Evento['request']> = {}) => {
  const e = invia('fetch', { url: new URL(percorso, SITO).href, ...r })
  const testo = await e.risposta?.then((x) => x.text())
  await Promise.all(e.attese)
  return testo
}
const naviga = (percorso: string) => chiedi(percorso, { mode: 'navigate' })
const nomi = () => [...m.tutte.keys()]

test('installazione: scarica tutto di nuovo, senza fidarsi della memoria del browser', async () => {
  await installa()
  // Con la versione in fondo: per qualche minuto dopo una pubblicazione la rete di distribuzione dà ancora i file di prima, che resterebbero fino alla versione dopo.
  expect(rete.mock.calls.map(([r, o]) => [chiesto(r), o?.cache])).toEqual(FILE.map((f) => [`${new URL(f, SITO).href}?nuova`, 'reload']))
  expect([...m.apri('casa4-nuova').keys()]).toEqual(FILE.map((f) => new URL(f, SITO).href))
  // Una risposta con un altro indirizzo ferma a volte Firefox sul foglio di stile.
  expect([...m.apri('casa4-nuova').values()].map((r) => r.url)).toEqual(FILE.map(() => ''))
})
test.each([
  ['un file manca', 'assets/index-a.css', () => new Response('', { status: 404 })],
  ['la pagina è ancora quella di prima, e chiede file di prima', '', () => new Response('<script src="/il-mio-frigo/assets/index-VECCHIA.js">')],
])('%s: non si installa e non lascia niente', async (_, quale, risposta) => {
  rete.mockImplementation((r) => Promise.resolve(indirizzo(r) === SITO + quale ? risposta() : new Response(PAGINA)))
  await expect(installa()).rejects.toThrow()
  expect(nomi()).toEqual([])
  expect(salta).not.toHaveBeenCalled()
})
test('memoria piena a metà: non si installa e non lascia pezzi', async () => {
  m.caches.open = (n) => { m.apri(n); return Promise.resolve({ put: () => Promise.reject(new Error('piena')) }) }
  await expect(installa()).rejects.toThrow('piena')
  expect(nomi()).toEqual([])
})

test.each([
  ['prima installazione', [], true],
  ['c\'era il segnaposto pubblicato il 31/12/2026, che non crea memorie', ['frigo-foto'], true],
  ['c\'era la 3.1', ['frigo-a1', 'frigo-foto'], true],
  ['c\'era la 3.1, con le foto nate prima', ['frigo-foto', 'frigo-a1'], true],
  ['c\'era la 3.1 e un tentativo di questa versione', ['frigo-a1', 'casa4-nuova'], true],
  ['ritorno alla 3.1 dopo una 4.0', ['casa4-vecchia', 'frigo-b2'], true],
  ['c\'era la 4.0', ['casa4-vecchia'], false],
  ['c\'era la 4.0, dopo la 3.1 e le foto', ['frigo-a1', 'casa4-vecchia', 'frigo-foto'], false],
])('%s: con le memorie %j passa subito = %s', async (_, prima, subito) => {
  prima.forEach(m.apri)
  await installa()
  expect(salta).toHaveBeenCalledTimes(subito ? 1 : 0)
})
test('se aspetta, passa quando la pagina lo chiede e non per altri messaggi', () => {
  invia('message', { data: 'altro' })
  expect(salta).not.toHaveBeenCalled()
  invia('message', { data: 'passa' })
  expect(salta).toHaveBeenCalledOnce()
})
test('attivazione: tiene la propria memoria, la più recente delle altre e tutte quelle della 3.1', async () => {
  for (const n of ['casa4-1', 'frigo-a1', 'casa4-2', 'frigo-foto', 'casa4-nuova', 'altro']) m.apri(n)
  await attiva()
  expect(nomi()).toEqual(['frigo-a1', 'casa4-2', 'frigo-foto', 'casa4-nuova', 'altro'])
})

test('la pagina dell\'app viene dalla propria versione, anche con una ricerca o con index.html', async () => {
  await installa()
  rete.mockRejectedValue(new Error('senza rete'))
  m.apri('casa4-vecchia').set(SITO, new Response('vecchia'))
  for (const p of ['', '?da=casa', 'index.html', 'index.html?x=1']) expect(await naviga(p)).toBe(PAGINA)
})
test('se la pagina conservata non c\'è più, si chiede alla rete', async () => {
  m.apri('frigo-a1').set(SITO, new Response('3.1'))
  expect(await naviga('')).toBe(PAGINA)
})
test.each([
  ['un\'altra pagina del sito', { url: `${SITO}frigo.apk`, mode: 'navigate' }],
  ['le licenze aperte da sole', { url: `${SITO}licenze.txt`, mode: 'navigate' }],
  ['la 3.1 in v3/', { url: `${SITO}v3/`, mode: 'navigate' }],
  ['un file della 3.1 in v3/', { url: `${SITO}v3/js/app.js` }],
  ['fuori dalla cartella dell\'app', { url: 'https://casa.example/altro/x.js' }],
  ['Supabase', { url: 'https://x.supabase.co/rest/v1/prodotto' }],
  ['Cloudflare', { url: 'https://challenges.cloudflare.com/turnstile/v0/api.js', mode: 'no-cors' }],
  ['Open Food Facts', { url: 'https://world.openfoodfacts.org/api/v2/product/1' }],
  ['un invio', { url: `${SITO}assets/index-a.js`, method: 'POST' }],
])('%s: non si tocca', async (_, richiesta) => {
  await installa()
  rete.mockClear()
  const e = invia('fetch', richiesta)
  expect([e.risposta, e.attese, rete.mock.calls]).toEqual([undefined, [], []])
})

test('i file: prima la propria memoria, poi le altre, poi la rete', async () => {
  m.apri('casa4-vecchia').set(`${SITO}assets/index-a.js`, new Response('sbagliato')).set(`${SITO}assets/vecchio.js`, new Response('di prima'))
  m.apri('frigo-a1').set(`${SITO}js/app.js`, new Response('della 3.1'))
  await installa()
  rete.mockClear()
  expect(await chiedi('assets/index-a.js')).toBe('rete assets/index-a.js')
  expect(await chiedi('assets/vecchio.js')).toBe('di prima')
  expect(await chiedi('js/app.js')).toBe('della 3.1')
  expect(rete).not.toHaveBeenCalled()
})
test('ciò che di assets arriva dalla rete si conserva; il resto e gli errori no', async () => {
  expect(await chiedi('assets/lettore.wasm')).toBe('rete assets/lettore.wasm')
  await chiedi('licenze.txt')
  rete.mockResolvedValue(new Response('non c\'è', { status: 404 }))
  expect(await chiedi('assets/sparito.js')).toBe('non c\'è')
  expect([...m.apri('casa4-nuova').keys()]).toEqual([`${SITO}assets/lettore.wasm`])
  rete.mockRejectedValue(new Error('senza rete'))
  expect(await chiedi('assets/lettore.wasm')).toBe('rete assets/lettore.wasm')
})
