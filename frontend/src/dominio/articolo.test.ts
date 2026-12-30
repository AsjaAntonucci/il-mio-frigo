import { expect, test } from 'vitest'
import { schemaArticolo } from './articolo.ts'

const buono = { codice: null, nome: 'Latte intero', marca: 'Granarolo', descrizione: '', categoria: 'latte', icona: null, formato: '1 l', quantita: 2, posto: 'frigo', scadenza: '2027-01-01', stimata: false }
const va = (x: object) => schemaArticolo.safeParse({ ...buono, ...x }).success

test('articolo valido; toglie gli spazi ai lati', () => {
  expect(schemaArticolo.parse({ ...buono, nome: '  Latte  ' }).nome).toBe('Latte')
})
test.each([
  ['nome', 'x'.repeat(120), 'x'.repeat(121)],
  ['marca', 'x'.repeat(80), 'x'.repeat(81)],
  ['descrizione', 'x'.repeat(160), 'x'.repeat(161)],
  ['formato', 'x'.repeat(40), 'x'.repeat(41)],
  ['nome', 'a', '   '],
  ['quantita', 1, 0],
  ['quantita', 99, 100],
  ['quantita', 5, 1.5],
  ['scadenza', '2000-01-01', '1999-12-31'],
  ['scadenza', '2100-12-31', '2101-01-01'],
  ['scadenza', '2028-02-29', '2027-02-29'],
  ['categoria', 'uova', 'toString'],
  // Una chiave di un'app più nuova si conserva: qui conta solo la forma che accetta il database.
  ['categoria', 'futura', 'Due parole'],
  ['icona', 'banane', 'x'.repeat(31)],
  ['posto', 'freezer', 'cantina'],
  ['codice', '8076800195057', '8076800195058'],
])('%s: accetta %s, rifiuta %s', (campo, si, no) => {
  expect(va({ [campo]: si })).toBe(true)
  expect(va({ [campo]: no })).toBe(false)
})
test('una emoji conta come un carattere, come nel database', () => {
  expect(va({ nome: '🍎'.repeat(120) })).toBe(true)
  expect(va({ nome: '🍎'.repeat(121) })).toBe(false)
})
test("messaggi d'errore in italiano, pronti per il modulo", () => {
  const r = schemaArticolo.safeParse({ ...buono, nome: '', quantita: 0, scadenza: '' })
  expect(r.error?.issues.map((i) => i.message)).toEqual(['Scrivi il nome del prodotto', 'La quantità va da 1 a 99', 'Scegli una data di scadenza valida'])
})
