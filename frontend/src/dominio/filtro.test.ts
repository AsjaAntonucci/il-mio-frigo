import { expect, test } from 'vitest'
import { filtra, postoDa } from './filtro.ts'

const L = [
  { nome: 'Caffè macinato', marca: 'Lavazza', posto: 'dispensa' }, { nome: 'Latte intero', marca: 'Granarolo', posto: 'frigo' },
  { nome: 'Piselli', marca: '', posto: 'freezer' }, { nome: "Olio d’oliva", marca: '', posto: 'dispensa' },
] as const
const nomi = (testo: string, posto: Parameters<typeof filtra>[1]['posto'] = null) => filtra(L, { testo, posto }).map((a) => a.nome)

test('senza filtri resta tutto', () => { expect(filtra(L, { testo: '  ', posto: null })).toHaveLength(4) })
test('maiuscole, accenti, apostrofi e ordine delle parole non contano', () => {
  expect(nomi('caffe')).toEqual(['Caffè macinato'])
  expect(nomi('CAFFÈ')).toEqual(['Caffè macinato'])
  expect(nomi('granarolo lat')).toEqual(['Latte intero'])
  expect(nomi("d'oliva")).toEqual(['Olio d’oliva'])
  expect(nomi('latte lavazza')).toEqual([])
})
test('posto e testo insieme', () => {
  expect(nomi('', 'dispensa')).toHaveLength(2)
  expect(nomi('caffe', 'frigo')).toEqual([])
})
test("un posto inventato nell'indirizzo vale come Tutto", () => {
  expect([postoDa('freezer'), postoDa('cantina'), postoDa(null)]).toEqual(['freezer', null, null])
})
