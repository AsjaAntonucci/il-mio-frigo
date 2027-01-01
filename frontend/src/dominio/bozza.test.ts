import { expect, test } from 'vitest'
import { campiMancanti, daArticolo, nuovaBozza, perIlDatabase, scegliCategoria, scegliPosto, scriviNome } from './bozza.ts'
import { CATALOGO } from './categorie.ts'

const SPAGHETTI = { nome: 'Spaghetti n.5', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa', fonte: 'openfoodfacts' } as const

test('dal nome si propongono categoria e posto', () => {
  expect(scriviNome(nuovaBozza(null), 'Banane', CATALOGO).dati).toMatchObject({ nome: 'Banane', categoria: 'banane', posto: CATALOGO.di('banane').posto })
  expect(scriviNome(nuovaBozza(null), 'Spinaci surgelati', CATALOGO).dati.posto).toBe('freezer')
})
test('ciò che si è toccato a mano resta', () => {
  const conPosto = scegliPosto(scriviNome(nuovaBozza(null), 'Latte', CATALOGO), 'dispensa')
  expect(scriviNome(conPosto, 'Spinaci surgelati', CATALOGO).dati).toMatchObject({ posto: 'dispensa' })
  const conCategoria = scegliCategoria(nuovaBozza(null), 'gelato', CATALOGO)
  expect(conCategoria.dati).toMatchObject({ categoria: 'gelato', posto: 'freezer' })
  expect(scriviNome(conCategoria, 'Latte', CATALOGO).dati.categoria).toBe('gelato')
})
test('prodotto trovato: correggere il nome non cambia ciò che si sa già', () => {
  const b = nuovaBozza('8076800195057', SPAGHETTI)
  expect(b).toMatchObject({ codice: '8076800195057', fonte: 'openfoodfacts', dati: { nome: 'Spaghetti n.5', scadenza: null, quantita: 1, stimata: false } })
  expect(scriviNome(b, 'Latte', CATALOGO).dati).toMatchObject({ categoria: 'spaghetti', posto: 'dispensa' })
  // Di una categoria sconosciuta invece non si sa niente.
  expect(scriviNome(nuovaBozza('8076800195057', { ...SPAGHETTI, categoria: 'altro' }), 'Latte', CATALOGO).dati.categoria).toBe('latte')
})
test('che cosa manca', () => {
  expect(campiMancanti(nuovaBozza('8076800195057', SPAGHETTI))).toEqual([])
  expect(campiMancanti(nuovaBozza('8076800195057', { ...SPAGHETTI, marca: '', formato: '' }))).toEqual(['marca', 'formato'])
  expect(campiMancanti(nuovaBozza('8076800195057'))).toEqual(['nome', 'marca', 'formato', 'categoria'])
})
test('ogni bozza ha il suo numero: salvarla due volte non fa due prodotti', () => {
  expect(nuovaBozza(null).id).toMatch(/^[0-9a-f-]{36}$/)
  expect(nuovaBozza(null).id).not.toBe(nuovaBozza(null).id)
})
test('dal prodotto alla bozza e ritorno non si perde niente', () => {
  const dati = { id: 'x', codice: null, nome: 'Latte', marca: '', descrizione: 'per il caffè', categoria: 'futura', icona: 'burro', formato: '', quantita: 2, posto: 'frigo' as const, scadenza: '2027-01-02', stimata: true }
  const a = { ...dati, versione: 3, creato_da: null, creato_il: '', modificato_da: null }
  expect(perIlDatabase(daArticolo(a), '2027-01-02')).toEqual(dati)
})
test('una categoria appena creata porta con sé il suo posto, se non lo si è già scelto', () => {
  const nuova = 'miaabcdefghijkl'
  expect(scegliCategoria(nuovaBozza(null), nuova, CATALOGO, 'dispensa').dati.posto).toBe('dispensa')
  expect(scegliCategoria(scegliPosto(nuovaBozza(null), 'freezer'), nuova, CATALOGO, 'dispensa').dati.posto).toBe('freezer')
})
