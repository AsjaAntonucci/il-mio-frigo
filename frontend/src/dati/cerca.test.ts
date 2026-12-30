import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cercaProdotto } from './cerca.ts'
import { supabase } from './supabase.ts'

const CODICE = '8076800195057'
const PRODOTTO = { nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa' }
const rete = vi.fn<typeof fetch>()
const json = (stato: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status: stato, headers: { 'Content-Type': 'application/json' } })
const DA_CERCARE = () => json(200, { esito: 'da_cercare' })
const corpi = () => rete.mock.calls.map(([, dati]) => dati?.body).filter((c) => typeof c === 'string').map((c) => JSON.parse(c) as unknown)
/** Risposte della nostra funzione e, se la si interroga, dell'archivio. */
function risposte(funzione: () => Response | Promise<Response>, archivio?: () => Response | Promise<Response>) {
  rete.mockImplementation(async (dove) => {
    const url = dove instanceof Request ? dove.url : dove.toString()
    if (url.endsWith('/functions/v1/cerca-prodotto')) return funzione()
    if (url.startsWith('https://world.openfoodfacts.org/') && archivio) return archivio()
    throw new Error(`Richiesta non prevista: ${url}`)
  })
}
beforeEach(() => { rete.mockReset(); vi.stubGlobal('fetch', rete) })
afterEach(() => { vi.unstubAllGlobals() })

const inOrdine = (...r: (() => Response | Promise<Response>)[]) => () => r.shift()?.() ?? json(500, {})
const cercaConPassi = async (attesa?: number) => {
  const passi: string[] = []
  return { esito: await cercaProdotto(CODICE, { onPasso: (p) => passi.push(p), ...(attesa !== undefined && { attesa }) }), passi }
}
const TROVATO = { esito: 'trovato', prodotto: { ...PRODOTTO, fonte: 'openfoodfacts' } }

test('nel catalogo: una richiesta sola e un passo solo', async () => {
  risposte(() => json(200, TROVATO))
  expect(await cercaConPassi()).toEqual({ esito: TROVATO, passi: ['catalogo'] })
  expect(corpi()).toEqual([{ codice: CODICE, solo: 'catalogo' }])
})
test('non basta il catalogo: secondo momento, e secondo passo', async () => {
  risposte(inOrdine(DA_CERCARE, () => json(200, TROVATO)))
  expect(await cercaConPassi()).toEqual({ esito: TROVATO, passi: ['catalogo', 'archivio'] })
  expect(corpi()).toEqual([{ codice: CODICE, solo: 'catalogo' }, { codice: CODICE }])
})
test('l\'attesa massima vale in tutto, non per ogni momento', async () => {
  const lenta = (ms: number, r: () => Response) => () => new Promise<Response>((ok) => { setTimeout(() => { ok(r()) }, ms) })
  risposte(inOrdine(lenta(120, DA_CERCARE), lenta(120, () => json(200, TROVATO))))
  expect(await cercaConPassi(180)).toEqual({ esito: { esito: 'non_raggiungibile' }, passi: ['catalogo', 'archivio'] })
})
test('il server insiste a dire di cercare: non si gira a vuoto', async () => {
  risposte(DA_CERCARE)
  expect((await cercaConPassi()).esito).toEqual({ esito: 'non_raggiungibile' })
  expect(rete).toHaveBeenCalledTimes(2)
})
test('sconosciuto', async () => {
  risposte(() => json(200, { esito: 'sconosciuto' }))
  expect(await cercaProdotto(CODICE)).toEqual({ esito: 'sconosciuto' })
})
test('categoria che questa versione dell\'app non conosce: si conserva', async () => {
  risposte(() => json(200, { esito: 'trovato', prodotto: { ...PRODOTTO, categoria: 'alghe', fonte: 'openfoodfacts' } }))
  expect(await cercaProdotto(CODICE)).toMatchObject({ prodotto: { nome: 'Spaghetti n.5', categoria: 'alghe' } })
})
test('etichetta della bilancia del negozio: non si cerca', async () => {
  const onPasso = vi.fn()
  expect(await cercaProdotto('2012345678903', { onPasso })).toEqual({ esito: 'sconosciuto' })
  expect(onPasso).not.toHaveBeenCalled()
  expect(rete).not.toHaveBeenCalled()
})
test('server al limite: il telefono chiede da solo all\'archivio', async () => {
  risposte(inOrdine(DA_CERCARE, () => json(200, { esito: 'occupato' })), () => json(200, { status: 1, product: { product_name: 'Spaghetti n.5', brands: 'Barilla', quantity: '500 g' } }))
  expect(await cercaProdotto(CODICE)).toEqual({ esito: 'trovato', prodotto: { ...PRODOTTO, fonte: 'openfoodfacts' } })
  expect(rete).toHaveBeenCalledTimes(3)
})
test('al limite anche il telefono', async () => {
  risposte(() => json(200, { esito: 'occupato' }), () => json(429, {}))
  expect(await cercaProdotto(CODICE)).toEqual({ esito: 'non_raggiungibile' })
})
test.each<[string, () => Response | Promise<Response>]>([
  ['senza rete', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['accesso scaduto', () => json(401, { errore: 'accesso' })],
  ['troppe richieste', () => json(429, { errore: 'troppe' })],
  ['guasto', () => json(500, {})],
  ['risposta di forma diversa', () => json(200, { esito: 'trovato', prodotto: { nome: 3 } })],
])('%s: non raggiungibile, senza altre richieste', async (_, funzione) => {
  risposte(funzione)
  expect(await cercaProdotto(CODICE)).toEqual({ esito: 'non_raggiungibile' })
  expect(rete).toHaveBeenCalledTimes(1)
})
test('oltre l\'attesa massima smette, anche se è fermo il rinnovo dell\'accesso', async () => {
  vi.spyOn(supabase.auth, 'getSession').mockReturnValue(new Promise(() => { /* mai */ }))
  risposte(() => new Promise(() => { /* mai */ }))
  expect(await cercaProdotto(CODICE, { attesa: 30 })).toEqual({ esito: 'non_raggiungibile' })
})
