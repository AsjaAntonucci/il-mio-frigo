import { expect, test } from 'vitest'
import { codiceDelNegozio, doppiaLettura, filtroLetture, normalizzaCodice } from './codice.ts'

test.each([
  ['8076800195057', '8076800195057'],
  ['8076800195058', null],
  ['036000291452', '0036000291452'],
  ['96385074', '96385074'],
  [' 8076 8001-95057 ', '8076800195057'],
  ['', null],
  ['abc', null],
  ['123', null],
])('codice "%s"', (letto, atteso) => {
  expect(normalizzaCodice(letto)).toBe(atteso)
})

test('etichette della bilancia del negozio', () => {
  expect(codiceDelNegozio('2112345004567')).toBe(true)
  expect(codiceDelNegozio('8076800195057')).toBe(false)
  expect(codiceDelNegozio('0036000291452')).toBe(false)
})

test('risponde solo alla seconda lettura uguale di fila', () => {
  const l = doppiaLettura()
  expect([l('A'), l('B'), l('B')]).toEqual([null, null, 'B'])
  const m = doppiaLettura()
  expect([m('A'), m('B'), m('A'), m('A')]).toEqual([null, null, null, 'A'])
})

test('caso 1: il prodotto appena gestito non si rilegge finché resta davanti alla fotocamera', () => {
  const [A, B] = ['8076800195057', '96385074'], f = filtroLetture()
  expect(f.letto(A, 0)).toBeNull()
  expect(f.letto(A, 100)).toBe(A)
  f.gestito(A)
  expect(f.letto(A, 5000)).toBeNull()
  expect(f.letto(A, 5100)).toBeNull()
  f.letto(null, 5200); f.letto(null, 6800) // tolto per un secondo e mezzo
  expect(f.letto(A, 6900)).toBeNull()
  expect(f.letto(A, 7000)).toBe(A) // rimesso apposta
  f.gestito(A)
  f.letto(B, 7100)
  expect(f.letto(B, 7200)).toBe(B) // un altro prodotto passa subito
})
test('qualche fotogramma mosso non conta come prodotto tolto, né interrompe la doppia lettura', () => {
  const A = '8076800195057', f = filtroLetture()
  f.letto(A, 0)
  f.letto(null, 100)
  expect(f.letto(A, 200)).toBe(A)
  f.gestito(A)
  f.letto(null, 300); f.letto(A, 1000); f.letto(null, 1100); f.letto(null, 2500)
  f.letto(A, 2550)
  expect(f.letto(A, 2600)).toBeNull()
})
test('con la scheda aperta non si legge: quel tempo non vale come prodotto tolto', () => {
  const A = '8076800195057', f = filtroLetture()
  f.letto(A, 0); f.letto(A, 100); f.gestito(A)
  f.letto(null, 60_000)
  f.letto(A, 60_100)
  expect(f.letto(A, 60_200)).toBeNull()
})
