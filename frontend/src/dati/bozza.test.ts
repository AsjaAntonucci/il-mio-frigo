import { beforeEach, expect, test } from 'vitest'
import { nuovaBozza } from '@/dominio/bozza.ts'
import { cancellaBozza, leggiBozza, salvaBozza } from './bozza.ts'
import { cancellaCopiaLocale } from './copia.ts'

beforeEach(() => { sessionStorage.clear(); localStorage.clear() })
const A = '8076800195057'

test('si riprende solo con lo stesso codice', () => {
  const b = nuovaBozza(A)
  salvaBozza(b, 'anna')
  expect(leggiBozza(A, 'anna')).toEqual(b)
  expect(leggiBozza(null, 'anna')).toBeNull()
  cancellaBozza()
  expect(leggiBozza(A, 'anna')).toBeNull()
})
test('illeggibile o di una versione vecchia: si riparte da capo', () => {
  for (const testo of ['{', '{}', '{"utente":"anna","bozza":{"id":3}}']) {
    sessionStorage.setItem('frigo4.bozza', testo)
    expect(leggiBozza(null, 'anna')).toBeNull()
  }
})
test('accesso scaduto: resta per la stessa persona, non per un\'altra né dopo "Esci"', () => {
  localStorage.setItem('frigo4.utente', 'anna')
  salvaBozza(nuovaBozza(null), 'anna')
  cancellaCopiaLocale('anna')
  expect(leggiBozza(null, 'anna')).not.toBeNull()
  expect(localStorage.getItem('frigo4.utente')).toBeNull()
  cancellaCopiaLocale('bruno')
  expect(leggiBozza(null, 'anna')).toBeNull()
  salvaBozza(nuovaBozza(null), 'anna')
  cancellaCopiaLocale()
  expect(leggiBozza(null, 'anna')).toBeNull()
})
test('non la vede un altro, e cancellando per id si tocca solo quella', () => {
  const b = nuovaBozza(null)
  salvaBozza(b, 'anna')
  expect(leggiBozza(null, 'bruno')).toBeNull()
  cancellaBozza(crypto.randomUUID())
  expect(leggiBozza(null, 'anna')).toEqual(b)
  cancellaBozza(b.id)
  expect(leggiBozza(null, 'anna')).toBeNull()
})
