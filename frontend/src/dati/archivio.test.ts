import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { chiediArchivio } from './archivio.ts'

const rete = vi.fn<typeof fetch>()
beforeEach(() => { rete.mockReset(); vi.stubGlobal('fetch', rete) })
afterEach(() => { vi.unstubAllGlobals() })

const CODICE = '8076800195057'
const risponde = (stato: number, corpo: unknown) =>
  rete.mockResolvedValue(new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status: stato }))
const prodotto = (dati: object) => risponde(200, { code: CODICE, status: 1, product: dati })
/** Risposta vera dell'archivio, accorciata. */
const SPAGHETTI = {
  brands: 'Barilla, BARILLA NORGE AS', product_name: 'Spaghetti N°5', product_name_it: 'Spaghetti n.5', product_type: 'food', quantity: '500 g',
  categories_tags: ['en:plant-based-foods-and-beverages', 'en:pastas', 'en:dry-pastas', 'en:spaghetti'],
}

test('un alimento: nome italiano, prima marca, categoria e posto', async () => {
  prodotto(SPAGHETTI)
  expect(await chiediArchivio(CODICE)).toEqual({
    esito: 'trovato', prodotto: { nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa' },
  })
  const indirizzo = new URL(rete.mock.calls[0]?.[0] as string)
  expect(indirizzo.pathname).toBe(`/api/v2/product/${CODICE}.json`)
  expect(indirizzo.searchParams.get('product_type')).toBe('all')
})
test('senza nome italiano vale quello generale', async () => {
  prodotto({ ...SPAGHETTI, product_name_it: '' })
  expect(await chiediArchivio(CODICE)).toMatchObject({ prodotto: { nome: 'Spaghetti N°5' } })
})
test.each([
  ['beauty', 'Crema alle mandorle', 'igiene'],
  ['petfood', 'Bocconcini di manzo', 'animali'],
  ['product', 'Limone verde', 'casa'],
  ['beauty', 'Shampoo delicato', 'shampoo'],
])('archivio %s: "%s" non diventa un cibo', async (tipo, nome, categoria) => {
  prodotto({ product_type: tipo, product_name: nome })
  expect(await chiediArchivio(CODICE)).toMatchObject({ prodotto: { nome, categoria, posto: 'dispensa' } })
})
test('ciò che l\'archivio dice surgelato va in freezer', async () => {
  prodotto({ product_type: 'food', product_name: 'Spinaci in foglia', categories_tags: ['en:frozen-foods', 'en:spinachs'] })
  expect(await chiediArchivio(CODICE)).toMatchObject({ prodotto: { categoria: 'spinaci', posto: 'freezer' } })
})
test('testi troppo lunghi, a capo e caratteri invisibili si ripuliscono', async () => {
  prodotto({ product_name: ` Latte\n\u0000\ud800 ${'🥛'.repeat(200)}`, brands: 'M'.repeat(200), quantity: '9'.repeat(200) })
  const r = await chiediArchivio(CODICE)
  if (r.esito !== 'trovato') throw new Error(r.esito)
  expect(r.prodotto.nome).toMatch(/^Latte 🥛+$/u)
  expect([r.prodotto.nome, r.prodotto.marca, r.prodotto.formato].map((s) => Array.from(s).length)).toEqual([120, 80, 40])
})

test.each([['400 g e', '400 g'], ['1 l ℮', '1 l'], ['6 pezzi e', '6 pezzi e'], ['500 g', '500 g']])('formato "%s": senza il simbolo di peso stimato', async (scritto, atteso) => {
  prodotto({ product_name: 'Nutella', quantity: scritto })
  expect(await chiediArchivio(CODICE)).toMatchObject({ prodotto: { formato: atteso } })
})

describe('sconosciuto', () => {
  test.each([404, 200])('l\'archivio dice di non averlo (%i)', async (stato) => {
    risponde(stato, { code: CODICE, status: 0, status_verbose: 'product not found' })
    expect(await chiediArchivio(CODICE)).toEqual({ esito: 'sconosciuto' })
  })
  test('c\'è ma senza nome', async () => {
    prodotto({ product_name: ' ', brands: 'Unilever', product_type: 'beauty' })
    expect(await chiediArchivio(CODICE)).toEqual({ esito: 'sconosciuto' })
  })
})

test.each([429, 503])('stato %i: occupato', async (stato) => {
  risponde(stato, 'Too many requests')
  expect(await chiediArchivio(CODICE)).toEqual({ esito: 'occupato' })
})

describe('un guasto non è mai "sconosciuto"', () => {
  test.each<[string, number, unknown]>([
    ['errore del server', 500, { status: 0 }],
    ['pagina al posto dei dati', 404, '<html>Not found</html>'],
    ['risposta tagliata', 200, '{"status":1,"product":{"product_na'],
    ['risposta vuota', 200, 'null'],
    ['prodotto mancante', 200, { status: 1 }],
    ['prodotto di forma diversa', 200, { status: 1, product: 'Spaghetti' }],
  ])('%s', async (_, stato, corpo) => {
    risponde(stato, corpo)
    expect(await chiediArchivio(CODICE)).toEqual({ esito: 'non_raggiungibile' })
  })
  test('senza rete', async () => {
    rete.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await chiediArchivio(CODICE)).toEqual({ esito: 'non_raggiungibile' })
  })
  test('troppo lento', async () => {
    rete.mockImplementation((_, dati) => new Promise((_, no) => { dati?.signal?.addEventListener('abort', () => { no(new Error('scaduto')) }) }))
    expect(await chiediArchivio(CODICE, { segnale: AbortSignal.timeout(20) })).toEqual({ esito: 'non_raggiungibile' })
  })
})
