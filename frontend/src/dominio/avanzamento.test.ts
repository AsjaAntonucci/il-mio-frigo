import { expect, test } from 'vitest'
import type { Ricerca } from '@/dati/cerca.ts'
import { vociRicerca } from './avanzamento.ts'

const C = '8076800195057'
const trovato = (altro: object = {}): Ricerca => ({ esito: 'trovato', prodotto: { nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa', fonte: 'openfoodfacts', ...altro } })
const LETTO = { testo: 'Leggo il codice', stato: 'fatto', nota: C }

test('nel catalogo: la riga di Open Food Facts non compare', () => {
  expect(vociRicerca(C, 'catalogo', trovato())).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'fatto', nota: 'Trovato' }, { testo: 'Compilo i campi', stato: 'fatto' }])
})
test('mentre si cerca', () => {
  expect(vociRicerca(C, 'catalogo', null)).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'ora' }, { testo: 'Cerco in Open Food Facts', stato: 'attesa' }, { testo: 'Compilo i campi', stato: 'attesa' }])
  expect(vociRicerca(C, 'archivio', null)).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'fatto', nota: "Non c'è ancora" }, { testo: 'Cerco in Open Food Facts', stato: 'ora' }, { testo: 'Compilo i campi', stato: 'attesa' }])
})
test('dall\'archivio: completo, con dei vuoti, o niente', () => {
  const terza = (e: Ricerca) => vociRicerca(C, 'archivio', e).slice(2)
  expect(terza(trovato())).toEqual([{ testo: 'Cerco in Open Food Facts', stato: 'fatto', nota: 'Trovato' }, { testo: 'Compilo i campi', stato: 'fatto' }])
  for (const vuoto of [{ marca: '' }, { formato: '' }, { categoria: 'altro' }]) expect(terza(trovato(vuoto))[0]).toMatchObject({ nota: 'Trovato, ma mancano dei dati' })
  expect(terza({ esito: 'sconosciuto' })).toEqual([{ testo: 'Cerco in Open Food Facts', stato: 'fatto', nota: 'Nessun risultato' }])
})
test('sconosciuto già ricordato dal catalogo', () => {
  expect(vociRicerca(C, 'catalogo', { esito: 'sconosciuto' })).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'fatto', nota: 'Nessun risultato' }])
})
test('senza rete ci si ferma dove si era arrivati', () => {
  expect(vociRicerca(C, 'catalogo', { esito: 'non_raggiungibile' })).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'fermo', nota: 'Internet non risponde' }])
  expect(vociRicerca(C, 'archivio', { esito: 'non_raggiungibile' })).toEqual([LETTO, { testo: 'Cerco nel database', stato: 'fatto', nota: "Non c'è ancora" }, { testo: 'Cerco in Open Food Facts', stato: 'fermo', nota: 'Non risponde' }])
})
test('etichetta del negozio: letto e basta', () => {
  expect(vociRicerca(C, null, { esito: 'sconosciuto' })).toEqual([LETTO])
})
