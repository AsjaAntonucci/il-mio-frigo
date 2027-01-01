import { expect, test } from 'vitest'
import { chiaveAvviso, daAvvisare, fraseAvviso, segnaVisti } from './avvisi.ts'
import { aggiungiGiorni } from './date.ts'

const OGGI = '2026-12-30'
const p = (nome: string, giorni: number) => ({ id: nome, nome, scadenza: aggiungiGiorni(OGGI, giorni) })

test('quattro soglie: scaduto, oggi, domani, entro 3 giorni', () => {
  const soglia = (g: number) => chiaveAvviso(p('x', g).scadenza, OGGI)?.split('|')[1]
  expect([-9, -1, 0, 1, 2, 3, 4].map(soglia)).toEqual(['scaduto', 'scaduto', 'oggi', 'domani', 'presto', 'presto', undefined])
})
test('una volta per soglia: visto oggi non torna, torna quando la soglia cambia o cambia la data', () => {
  const latte = p('Latte', 3), visti = segnaVisti([latte], OGGI)
  const domani = aggiungiGiorni(OGGI, 1), fra2 = aggiungiGiorni(OGGI, 2), scaduto = aggiungiGiorni(OGGI, 9)
  expect(daAvvisare([latte], {}, OGGI)).toEqual([latte])
  expect(daAvvisare([latte], visti, OGGI)).toEqual([])
  expect(daAvvisare([latte], visti, domani)).toEqual([])
  expect(daAvvisare([latte], visti, fra2)).toEqual([latte])
  const dopo = segnaVisti([latte], scaduto)
  expect(daAvvisare([latte], dopo, scaduto)).toEqual([])
  expect(daAvvisare([latte], dopo, aggiungiGiorni(OGGI, 20))).toEqual([])
  expect(daAvvisare([{ ...latte, scadenza: aggiungiGiorni(OGGI, 2) }], visti, OGGI)).toHaveLength(1)
})
test('chi non è più nel frigo non resta in memoria', () => {
  expect(Object.keys(segnaVisti([p('Latte', 0), p('Uova', 1), p('Riso', 90)], OGGI))).toEqual(['Latte', 'Uova'])
  expect(Object.keys(segnaVisti([p('Uova', 1)], OGGI))).toEqual(['Uova'])
})
test('la frase dice prima ciò che è scaduto, e non diventa lunga', () => {
  expect(fraseAvviso([p('Latte', 2), p('Pollo', 0), p('Mozzarella', -2), p('Zucchine', 1)], OGGI)).toBe('Scaduti: Mozzarella. Scadono oggi: Pollo. Domani: Zucchine. Entro 3 giorni: Latte.')
  expect(fraseAvviso(['A', 'B', 'C', 'D', 'E'].map((n) => p(n, 0)), OGGI)).toBe('Scadono oggi: A, B, C e altri 2.')
  expect(fraseAvviso(['A', 'B', 'C', 'D'].map((n) => p(n, 0)), OGGI)).toBe('Scadono oggi: A, B, C e un altro.')
  expect(fraseAvviso([p('A', 9)], OGGI)).toBe('')
})
test('i nomi sono nello stesso ordine dei ripiani: per scadenza, poi per nome', () => {
  expect(fraseAvviso([p('Zucchine', 1), p('Uova', 3), p('Spinaci', 1), p('Latte', 2)], OGGI)).toBe('Domani: Spinaci, Zucchine. Entro 3 giorni: Latte, Uova.')
})
