import { expect, test } from 'vitest'
import { CATALOGO, creaCatalogo } from './categorie.ts'

test.each([
  ['Banane bio', 'frutta', 'banane'],
  ['Kiwi', 'frutta', 'kiwi'],
  ['Cavolo nero', 'verdura', 'cavolonero'],
  ['Cipolla rossa', 'verdura', 'cipollarossa'],
  ['Prosciutto cotto', 'salumi', 'prosciuttocotto'],
  ['Piselli finissimi', 'surgelati', 'surgelati'],
  ['Cioccolato al latte', 'latte', 'latte'],
  ['Mozzarella', 'formaggio', 'formaggio'],
  ['Uova', 'altro', 'uova'],
  ['', 'altro', 'altro'],
])('%s in %s: icona %s', (nome, categoria, attesa) => {
  expect(CATALOGO.iconaPer(nome, categoria)).toBe(attesa)
})
test('una categoria propria ha il disegno scelto, qualunque sia il nome del prodotto', () => {
  const c = creaCatalogo([{ chiave: 'miaabcdefghijkl', nome: 'Orto', icona: 'zucchine', posto: 'frigo', giorni: 5 }])
  expect(c.iconaPer('Uova', 'miaabcdefghijkl')).toBe('zucchine')
})
test('una categoria che non si conosce segue il nome, come "Altro"', () => {
  expect(CATALOGO.iconaPer('Uova', 'futura')).toBe('uova')
})
