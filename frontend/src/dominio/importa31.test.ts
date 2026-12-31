import { expect, test } from 'vitest'
import { leggi31 } from './importa31.ts'

const OGGI = '2026-12-31'
/** Come le scrivono davvero: la 3.0 senza foto cercate, la 3.1 con. */
const DELLA_30 = { items: [{ id: 'mjs1ab2c', code: '', name: 'Uova', brand: '', img: '', food: 'uova', place: 'frigo', qty: 6, exp: '2027-01-10', est: true, added: '2026-12-29' }], shop: [], log: [], seen: {}, catalog: {}, snooze: 0, sync: null }
const DELLA_31 = {
  items: [
    { id: 'mjt5x9kq', code: '8076800195057', name: 'Spaghetti n.5', brand: 'Barilla', img: 'https://images.openfoodfacts.org/x.jpg', food: 'pasta', place: 'dispensa', qty: 2, exp: '2028-03-01', est: false, added: '2026-12-30' },
    { id: 'mjt5x9kr', code: '', name: 'Olio extravergine', brand: '', img: '', food: 'olio', place: 'dispensa', qty: 1, exp: '2027-09-01', est: true, added: '2026-12-30', nofoto: true },
  ],
  shop: [{ id: 's1', name: 'pane', done: false }, { id: 's2', name: 'Mele', done: true, img: '' }],
  log: [{ id: 'l1', name: 'Latte', food: 'latte', type: 'c', date: '2026-12-29' }, { id: 'l2', name: 'Insalata', food: 'insalata', type: 'b', date: '2026-12-30' }],
  seen: {}, catalog: {}, snooze: 0, sync: null, photos: {},
}
const leggi = (x: unknown) => leggi31(JSON.stringify(x), OGGI)
const uno = (x: object) => leggi({ items: [{ ...DELLA_31.items[0], ...x }] })?.articoli[0]

test('i dati della 3.1 diventano prodotti, spesa e movimenti della 4.0', () => {
  expect(leggi(DELLA_31)).toEqual({
    articoli: [
      { id: 'mjt5x9kq', codice: '8076800195057', nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'pasta', quantita: 2, posto: 'dispensa', scadenza: '2028-03-01', stimata: false, aggiunto: '2026-12-30' },
      { id: 'mjt5x9kr', codice: null, nome: 'Olio extravergine', marca: '', categoria: 'olio', quantita: 1, posto: 'dispensa', scadenza: '2027-09-01', stimata: true, aggiunto: '2026-12-30' },
    ],
    // Dalla più nuova, come le mostra la 4.0.
    spesa: [{ id: 's2', nome: 'Mele', categoria: 'mele', comprata: true }, { id: 's1', nome: 'Pane', categoria: 'pane', comprata: false }],
    movimenti: [{ id: 'l1', nome: 'Latte', categoria: 'latte', esito: 'consumato', quando: '2026-12-29' }, { id: 'l2', nome: 'Insalata', categoria: 'insalata', esito: 'buttato', quando: '2026-12-30' }],
    scartati: 0, collegato: false,
  })
})
test('anche quelli della 3.0', () => {
  expect(leggi(DELLA_30)?.articoli).toEqual([{ id: 'mjs1ab2c', codice: null, nome: 'Uova', marca: '', categoria: 'uova', quantita: 6, posto: 'frigo', scadenza: '2027-01-10', stimata: true, aggiunto: '2026-12-29' }])
})
test.each([[null], [''], ['{}'], ['null'], ['[]'], ['7'], ['{"items":['], ['{"items":{"0":{}},"shop":"x"}'], ['{"items":[],"shop":[],"log":[]}'], ['{"items":[null,3,"x",{}],"shop":[{}],"log":[{"type":"c"}]}']])('niente da copiare: %s', (testo) => {
  expect(leggi31(testo, OGGI)).toBeNull()
})
test('una riga rovinata non ferma le altre, e si conta', () => {
  const buono = DELLA_31.items[0]
  const r = leggi({ ...DELLA_31, items: [null, { ...buono, name: '  ' }, { ...buono, exp: '2027-02-30' }, { ...buono, exp: undefined }, { ...buono, exp: '1999-01-01' }, buono] })
  expect(r?.articoli.map((a) => a.nome)).toEqual(['Spaghetti n.5'])
  expect(r?.scartati).toBe(5)
})
test('ciò che non sta nei limiti si adatta', () => {
  expect(uno({ name: `  a\nb\u0000${'x'.repeat(200)}` })?.nome).toBe(`a b ${'x'.repeat(116)}`)
  expect(uno({ name: '🍎'.repeat(130) })?.nome).toBe('🍎'.repeat(120))
  expect(uno({ name: 'Mela\uD83C' })?.nome).toBe('Mela') // mezza emoji: il database la rifiuta
  expect(uno({ brand: 'y'.repeat(100) })?.marca).toHaveLength(80)
  expect(uno({ brand: undefined })?.marca).toBe('')
  expect([0, -3, 'x', null, 2.7, '4', 1000].map((qty) => uno({ qty })?.quantita)).toEqual([1, 1, 1, 1, 2, 4, 99])
  expect(uno({ place: 'cantina' })?.posto).toBe('frigo')
  expect(['036000291452', '8076800195058', 'abc', undefined].map((code) => uno({ code })?.codice)).toEqual(['0036000291452', null, null, null])
  expect(uno({ added: 'ieri' })?.aggiunto).toBeNull()
  expect(uno({ est: undefined })?.stimata).toBe(false)
})
test('categoria: resta quella scelta; se manca, è sconosciuta o "Altro" si guarda il nome', () => {
  expect(uno({ name: 'Bevanda', food: 'latte' })?.categoria).toBe('latte')
  for (const food of [undefined, 'boh', 'altro', 'constructor']) expect(uno({ name: 'Uova fresche', food })?.categoria).toBe('uova')
  expect(uno({ name: 'Xyz', food: 'boh' })?.categoria).toBe('altro')
})
test('senza un numero suo il prodotto ne riceve uno, sempre lo stesso; due volte lo stesso numero: un prodotto', () => {
  const senza = uno({ id: undefined })?.id
  expect(senza).toMatch(/^.{1,40}$/)
  expect(uno({ id: '' })?.id).toBe(senza)
  expect(uno({ id: 'z'.repeat(41) })?.id).toBe(senza)
  expect(leggi({ items: [DELLA_31.items[0], DELLA_31.items[0]] })?.articoli).toHaveLength(1)
})
test('spesa: la stessa cosa scritta due volte resta una, da prendere se una delle due lo era', () => {
  const r = leggi({ shop: [{ id: 'a', name: 'Caffè', done: true }, { id: 'b', name: 'caffe', done: false }, { id: 'c', name: 'Sale', done: false }, { id: 'd', name: 'x'.repeat(90), done: 'no' }] })
  expect(r?.spesa.map((v) => [v.id, v.comprata])).toEqual([['d', false], ['c', false], ['b', false]])
  expect(r?.spesa[0]?.nome).toHaveLength(80)
})
test('movimenti: solo quelli con esito e giorno; mai nel futuro; al massimo gli ultimi 5000', () => {
  const m = (x: object) => ({ id: 'm', name: 'Latte', food: 'latte', type: 'c', date: '2026-12-01', ...x })
  expect(leggi({ log: [m({ type: 'x' }), m({ date: 'boh' }), m({ date: '2027-01-01' }), m({ name: '' })] })).toBeNull()
  const tanti = leggi({ log: Array.from({ length: 5100 }, (_, i) => m({ id: `m${i}` })) })?.movimenti ?? []
  expect([tanti.length, tanti[0]?.id, tanti.at(-1)?.id]).toEqual([5000, 'm100', 'm5099'])
})
test('dice se la 3.1 era collegata ad altri dispositivi', () => {
  expect(leggi({ ...DELLA_31, sync: { key: 'k', token: 't', rev: 1, lam: 1, recs: {} } })?.collegato).toBe(true)
})
test('500 prodotti in un attimo', () => {
  const da = performance.now(), r = leggi({ items: Array.from({ length: 500 }, (_, i) => ({ ...DELLA_31.items[0], id: `p${i}`, name: `Prodotto ${i}`, food: 'altro' })) })
  expect(r?.articoli).toHaveLength(500)
  expect(performance.now() - da).toBeLessThan(1000)
})
