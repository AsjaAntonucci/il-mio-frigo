import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { cercaProdotto } from '@/dati/cerca.ts'
import { supabase } from '@/dati/supabase.ts'
import { normalizzaCodice } from '@/dominio/codice.ts'
import { gestisci } from '../../supabase/functions/cerca-prodotto/gestisci.ts'
import { amministratore, ANTI_BOT, CHIAVE, creaAccount, dispositivo, SUPABASE } from './locale.ts'

/** La funzione del server con il database locale vero e l'archivio online simulato. */
const SITO = 'http://127.0.0.1:4181'
const FUNZIONE = `${SUPABASE}/functions/v1/cerca-prodotto`
const veraRete = globalThis.fetch
const archivio = vi.fn<(dati?: RequestInit) => Promise<Response>>()
let db: SupabaseClient, chiave: string, codice: string

/** Codici mai usati, con la cifra di controllo giusta. */
function codiceNuovo(): string {
  const base = `99${String(Math.floor(Math.random() * 1e10)).padStart(10, '0')}`
  for (let c = 0; c < 10; c++) if (normalizzaCodice(base + String(c)) !== null) return base + String(c)
  throw new Error('impossibile')
}
const risponde = (stato: number, corpo: unknown) => { archivio.mockResolvedValue(new Response(JSON.stringify(corpo), { status: stato })) }
const TROVATO = { status: 1, product: { product_name_it: 'Spaghetti n.5', brands: 'Barilla', quantity: '500 g', product_type: 'food', categories_tags: ['en:pastas'] } }
const NON_CE = { status: 0, status_verbose: 'product not found' }
const SPAGHETTI = { nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa' }

function richiesta(corpo: unknown, testate: Record<string, string> = {}, metodo = 'POST') {
  return new Request(FUNZIONE, {
    method: metodo,
    headers: { Origin: SITO, Authorization: `Bearer ${chiave}`, 'Content-Type': 'application/json', ...testate },
    ...(metodo === 'POST' && { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }),
  })
}
async function chiama(r: Request = richiesta({ codice }), attesa?: number) {
  const risposta = await gestisci(r, { db, origini: [SITO], ...(attesa !== undefined && { attesa }) })
  return { stato: risposta.status, corpo: (await risposta.json()) as unknown, testate: risposta.headers }
}
const inCatalogo = async (c = codice): Promise<unknown[]> => (await db.from('catalogo').select('*').eq('codice', c).overrideTypes<object[]>()).data ?? []
const invecchia = async (giorni: number) => {
  const { error } = await db.from('catalogo').update({ controllato_il: new Date(Date.now() - giorni * 86_400_000).toISOString() }).eq('codice', codice)
  expect(error).toBeNull()
}

beforeAll(() => { db = amministratore() })
beforeEach(async () => {
  chiave = (await dispositivo(await creaAccount())).sessione.access_token
  codice = codiceNuovo()
  archivio.mockReset()
  vi.stubGlobal('fetch', (dove: RequestInfo | URL, dati?: RequestInit) => {
    const url = dove instanceof Request ? dove.url : dove.toString()
    return url.startsWith('https://world.openfoodfacts.org/') ? archivio(dati) : veraRete(dove, dati)
  })
})
afterEach(() => { vi.unstubAllGlobals() })

describe('catalogo e archivio', () => {
  test('trovato: entra nel catalogo e la volta dopo non si chiede più all\'archivio', async () => {
    risponde(200, TROVATO)
    expect(await chiama()).toMatchObject({ stato: 200, corpo: { esito: 'trovato', prodotto: { ...SPAGHETTI, fonte: 'openfoodfacts' } } })
    expect(await inCatalogo()).toMatchObject([{ trovato: true, ...SPAGHETTI, fonte: 'openfoodfacts' }])
    expect((await chiama()).corpo).toEqual({ esito: 'trovato', prodotto: { ...SPAGHETTI, fonte: 'openfoodfacts' } })
    expect(archivio).toHaveBeenCalledTimes(1)
  })
  test('un prodotto di igiene', async () => {
    risponde(200, { status: 1, product: { product_name: 'Crema alle mandorle', product_type: 'beauty' } })
    expect((await chiama()).corpo).toMatchObject({ prodotto: { categoria: 'igiene' } })
  })
  test('sconosciuto: si ricorda per 14 giorni, poi si ricontrolla', async () => {
    risponde(404, NON_CE)
    expect((await chiama()).corpo).toEqual({ esito: 'sconosciuto' })
    await invecchia(13.9)
    expect((await chiama()).corpo).toEqual({ esito: 'sconosciuto' })
    expect(archivio).toHaveBeenCalledTimes(1)
    await invecchia(14.1)
    risponde(200, TROVATO)
    expect((await chiama()).corpo).toMatchObject({ esito: 'trovato', prodotto: SPAGHETTI })
    expect(await inCatalogo()).toMatchObject([{ trovato: true, nome: 'Spaghetti n.5' }])
    expect((await chiama()).corpo).toMatchObject({ prodotto: { fonte: 'openfoodfacts' } })
  })
  test('solo catalogo: risponde se basta, altrimenti dice che è da cercare, e non chiama mai l\'archivio', async () => {
    const solo = async () => (await chiama(richiesta({ codice, solo: 'catalogo' }))).corpo
    expect(await solo()).toEqual({ esito: 'da_cercare' })
    expect(await inCatalogo()).toEqual([])
    risponde(200, TROVATO)
    await chiama()
    expect(await solo()).toEqual({ esito: 'trovato', prodotto: { ...SPAGHETTI, fonte: 'openfoodfacts' } })
    await invecchia(180.1)
    expect(await solo()).toEqual({ esito: 'da_cercare' })
    expect(archivio).toHaveBeenCalledTimes(1)
  })
  test('solo catalogo: ciò che 10 giorni fa era sconosciuto lo è ancora', async () => {
    risponde(404, NON_CE)
    await chiama()
    await invecchia(10)
    expect((await chiama(richiesta({ codice, solo: 'catalogo' }))).corpo).toEqual({ esito: 'sconosciuto' })
    await invecchia(14.1)
    expect((await chiama(richiesta({ codice, solo: 'catalogo' }))).corpo).toEqual({ esito: 'da_cercare' })
  })
  test('trovato: vale 180 giorni', async () => {
    risponde(200, TROVATO)
    await chiama()
    await invecchia(179.9)
    await chiama()
    expect(archivio).toHaveBeenCalledTimes(1)
    await invecchia(180.1)
    risponde(200, { status: 1, product: { product_name: 'Spaghetti grossi' } })
    expect((await chiama()).corpo).toMatchObject({ prodotto: { nome: 'Spaghetti grossi', fonte: 'openfoodfacts' } })
  })
  test.each([500, 429])('scaduto ma l\'archivio risponde %i: meglio il dato vecchio che niente', async (stato) => {
    risponde(200, TROVATO)
    await chiama()
    await invecchia(200)
    risponde(stato, {})
    expect((await chiama()).corpo).toEqual({ esito: 'trovato', prodotto: { ...SPAGHETTI, fonte: 'openfoodfacts' } })
  })
  test('chi l\'ha scritto resta anche quando risponde il catalogo: serve per la licenza dei dati', async () => {
    await db.from('catalogo').insert({ codice, trovato: true, ...SPAGHETTI, fonte: 'openfoodfacts' })
    expect((await chiama()).corpo).toMatchObject({ prodotto: { fonte: 'openfoodfacts' } })
  })
  test('etichetta della bilancia del negozio: né ricerca né catalogo', async () => {
    expect((await chiama(richiesta({ codice: '2012345678903' }))).corpo).toEqual({ esito: 'sconosciuto' })
    expect(archivio).not.toHaveBeenCalled()
    expect(await inCatalogo('2012345678903')).toEqual([])
  })
})

describe('i guasti non entrano nel catalogo', () => {
  test.each([429, 503])('archivio al limite (%i): lo dice al telefono', async (stato) => {
    risponde(stato, {})
    expect(await chiama()).toMatchObject({ stato: 200, corpo: { esito: 'occupato' } })
    expect(await inCatalogo()).toEqual([])
  })
  test('guasto, risposta malformata, rete assente', async () => {
    risponde(500, NON_CE)
    expect((await chiama()).corpo).toEqual({ esito: 'non_raggiungibile' })
    archivio.mockResolvedValue(new Response('{"status":1,"prod'))
    expect((await chiama()).corpo).toEqual({ esito: 'non_raggiungibile' })
    archivio.mockRejectedValue(new TypeError('Failed to fetch'))
    expect((await chiama()).corpo).toEqual({ esito: 'non_raggiungibile' })
    expect(await inCatalogo()).toEqual([])
  })
  test('troppo lento', async () => {
    archivio.mockImplementation((dati) => new Promise((_, no) => { dati?.signal?.addEventListener('abort', () => { no(new Error('scaduto')) }) }))
    expect((await chiama(undefined, 30)).corpo).toEqual({ esito: 'non_raggiungibile' })
    expect(await inCatalogo()).toEqual([])
  })
})

describe('chi può chiamare', () => {
  test.each<[string, Record<string, string>]>([
    ['senza accesso', { Authorization: '' }],
    ['con la sola chiave pubblica', { Authorization: `Bearer ${CHIAVE}` }],
    ['con un accesso inventato', { Authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.' }],
  ])('%s: 401', async (_, testate) => {
    expect((await chiama(richiesta({ codice }, testate))).stato).toBe(401)
    expect(archivio).not.toHaveBeenCalled()
  })
  test('account eliminato: 401 anche se l\'accesso non è ancora scaduto', async () => {
    const { data } = await db.auth.getUser(chiave)
    await db.auth.admin.deleteUser(data.user?.id ?? '')
    expect((await chiama()).stato).toBe(401)
  })
  test.each<[string, unknown]>([
    ['cifra di controllo errata', { codice: '8076800195058' }],
    ['non è un numero', { codice: '../../etc' }],
    ['numero e non testo', { codice: 8076800195057 }],
    ['senza codice', {}],
    ['nulla', null],
    ['non è JSON', '{"codice":'],
    ['troppo grande', { codice: '8076800195057', altro: 'x'.repeat(5000) }],
  ])('%s: 400', async (_, corpo) => {
    expect((await chiama(richiesta(corpo))).stato).toBe(400)
    expect(archivio).not.toHaveBeenCalled()
  })
  test('un altro sito, o nessuno: 403', async () => {
    const altro = await chiama(richiesta({ codice }, { Origin: 'https://example.com' }))
    expect(altro.stato).toBe(403)
    expect(altro.testate.get('Access-Control-Allow-Origin')).toBeNull()
    expect((await gestisci(new Request(FUNZIONE, { method: 'POST' }), { db, origini: [SITO] })).status).toBe(403)
  })
  test('il browser chiede il permesso prima di chiamare', async () => {
    const permesso = (sito: string) => gestisci(new Request(FUNZIONE, { method: 'OPTIONS', headers: { Origin: sito } }), { db, origini: [SITO] })
    const nostro = await permesso(SITO)
    expect([nostro.status, nostro.headers.get('Access-Control-Allow-Origin')]).toEqual([204, SITO])
    for (const t of ['authorization', 'apikey', 'content-type', 'x-client-info']) expect(nostro.headers.get('Access-Control-Allow-Headers')).toContain(t)
    expect((await permesso('https://example.com')).status).toBe(403)
  })
  test('solo POST', async () => { expect((await chiama(richiesta(null, {}, 'GET'))).stato).toBe(405) })
  test('la sessantunesima richiesta nello stesso minuto: 429, solo per quella persona', { retry: 1 }, async () => {
    const { data } = await db.auth.getUser(chiave)
    risponde(404, NON_CE)
    await Promise.all(Array.from({ length: 59 }, () => db.rpc('conta_richiesta', { p_utente: data.user?.id, p_massimo: 60 })))
    expect((await chiama()).stato).toBe(200)
    expect((await chiama()).stato).toBe(429)
    chiave = (await dispositivo(await creaAccount())).sessione.access_token
    expect((await chiama()).stato).toBe(200)
  })
})

describe('funzione accesa nel Supabase locale', () => {
  // In locale alla domanda preliminare del browser risponde il gateway: qui conta che la funzione stessa rifiuti gli altri siti.
  test('si chiama solo dal nostro sito e con un accesso', async () => {
    const stato = async (testate: Record<string, string>) => (await veraRete(richiesta({ codice: 'x' }, testate))).status
    expect(await stato({})).toBe(400)
    expect(await stato({ Origin: 'https://example.com' })).toBe(403)
    expect(await stato({ Authorization: `Bearer ${CHIAVE}` })).toBe(401)
  })
  test('dall\'app, con un prodotto del catalogo', async () => {
    const anna = await creaAccount()
    await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })
    await db.from('catalogo').insert({ codice, trovato: true, ...SPAGHETTI, fonte: 'openfoodfacts' })
    vi.stubGlobal('fetch', (dove: RequestInfo | URL, dati?: RequestInit) => {
      const testate = new Headers(dati?.headers)
      testate.set('Origin', SITO)
      return veraRete(dove, { ...dati, headers: testate })
    })
    expect(await cercaProdotto(codice)).toEqual({ esito: 'trovato', prodotto: { ...SPAGHETTI, fonte: 'openfoodfacts' } })
  })
})
