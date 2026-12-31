import { describe, expect, test } from 'vitest'
import { aggiungiGiorni, dataEstesa, dataValida, etichettaBreve, etichettaScadenza, giorniTra, momento, oggi, statoScadenza } from './date.ts'

const T = '2026-12-30'

test.each([
  ['2026-12-28', 'Scaduto da 2 giorni'],
  ['2026-12-29', 'Scaduto da 1 giorno'],
  ['2026-12-30', 'Oggi'],
  ['2026-12-31', 'Domani'],
  ['2027-01-01', 'Tra 2 giorni'],
  ['2027-01-13', 'Tra 14 giorni'],
  ['2027-01-14', '14 gen 2027'],
  ['2027-03-12', '12 mar 2027'],
])('scadenza %s: %s', (scadenza, testo) => {
  expect(etichettaScadenza(scadenza, T)).toBe(testo)
})

test.each([
  ['2026-12-28', 'Scaduto da 2 giorni'],
  ['2026-12-31', 'Domani'],
  ['2027-01-13', 'Tra 14 giorni'],
  ['2027-01-28', '28 gen'],
  ['2027-10-25', '25 ott'], // 299 giorni
  ['2027-10-26', 'ott 2027'], // 300 giorni
  ['2028-03-03', 'mar 2028'],
])('sul ripiano %s: %s', (scadenza, testo) => {
  expect(etichettaBreve(scadenza, T)).toBe(testo)
})
test('data per esteso', () => {
  expect(dataEstesa('2028-03-03')).toBe('3 marzo 2028')
  expect(dataEstesa('2026-12-30')).toBe('30 dicembre 2026')
})

describe('giorni', () => {
  test("cambio dell'ora, fine mese, anno bisestile", () => {
    expect(giorniTra('2027-03-27', '2027-03-29')).toBe(2)
    expect(giorniTra('2027-10-30', '2027-11-01')).toBe(2)
    expect(giorniTra(T, '2026-12-29')).toBe(-1)
    expect(aggiungiGiorni('2028-02-28', 1)).toBe('2028-02-29')
    expect(aggiungiGiorni(T, 3)).toBe('2027-01-02')
  })
  test('oggi è il giorno locale, anche a ridosso della mezzanotte', () => {
    expect(oggi(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
    expect(oggi(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
  })
})

test('stato: presto da oggi a 3 giorni', () => {
  expect([-1, 0, 1, 3, 4].map((n) => statoScadenza(aggiungiGiorni(T, n), T))).toEqual(['scaduto', 'presto', 'presto', 'presto', 'bene'])
})

test('riconosce le date che non esistono', () => {
  expect(['2028-02-29', T].map(dataValida)).toEqual([true, true])
  expect(['2027-02-29', '2027-13-01', '2027-1-1', '', '30/12/2026'].map(dataValida)).toEqual([false, false, false, false, false])
})

test.each([
  ['2026-12-31T18:20:00', 'alle 18:20'],
  ['2026-12-31T00:05:00', 'alle 00:05'],
  ['2026-12-30T23:59:00', 'ieri alle 23:59'],
  ['2026-12-29T18:20:00', 'il 29 dicembre alle 18:20'],
  ['2026-12-11T18:20:00', "l'11 dicembre alle 18:20"],
  ['2026-12-08T18:20:00', "l'8 dicembre alle 18:20"],
  ['2026-01-01T18:20:00', 'il 1 gennaio alle 18:20'],
  ['2025-12-28T18:20:00', 'il 28 dicembre 2025 alle 18:20'],
  ['2027-01-01T18:20:00', 'il 1 gennaio 2027 alle 18:20'], // L'orologio è stato spostato indietro.
])('quando si è letto, %s: %s', (letto, testo) => {
  expect(momento(new Date(letto).getTime(), '2026-12-31')).toBe(testo)
})
test('"ieri" vale anche a cavallo dell\'anno', () => {
  expect(momento(new Date('2026-12-31T18:20:00').getTime(), '2027-01-01')).toBe('ieri alle 18:20')
  expect(momento(new Date('2026-12-30T18:20:00').getTime(), '2027-01-01')).toBe('il 30 dicembre 2026 alle 18:20')
})
