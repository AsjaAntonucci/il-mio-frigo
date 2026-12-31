import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Articolo } from '@/dominio/articolo.ts'
import { cancellaCopia, cancellaCopiaLocale, CHIAVE_UTENTE, leggiCopia, salvaCopia } from './copia.ts'
import { ErroreDati } from './errori.ts'
import { caricaCopia, useStato } from './letture.ts'
import { useSenzaRete } from './rete.ts'
import { richieste } from './richieste.ts'

const LATTE: Articolo = {
  id: '1', codice: null, nome: 'Latte', marca: '', descrizione: '', categoria: 'latte', icona: null, formato: '', quantita: 1, posto: 'frigo',
  scadenza: '2027-01-05', stimata: false, versione: 1, creato_da: 'anna', creato_il: '2026-12-31T10:00:00Z', modificato_da: null,
}
const PANE = { id: '2', nome: 'Pane', categoria: 'pane', comprata: false }
const IERI = new Date('2026-12-30T18:20:00').getTime()
const rete = (si: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }) }
const leggi = (nome: string, utente: string, come: () => Promise<unknown>) => richieste.query({ queryKey: [nome, utente], queryFn: come, retry: false }).catch(() => undefined)

beforeEach(() => {
  richieste.clear()
  localStorage.clear()
  localStorage.setItem(CHIAVE_UTENTE, 'anna')
  rete(true)
})

test('una lettura riuscita resta sul dispositivo, con la sua ora, e alla riapertura si ritrova', async () => {
  vi.setSystemTime(IERI)
  await leggi('articoli', 'anna', () => Promise.resolve([LATTE]))
  await leggi('spesa', 'anna', () => Promise.resolve([PANE]))
  vi.useRealTimers()
  richieste.clear() // L'app si chiude.
  caricaCopia('anna')
  expect(richieste.getQueryState(['articoli', 'anna'])).toMatchObject({ data: [LATTE], dataUpdatedAt: IERI })
  expect(richieste.getQueryData(['spesa', 'anna'])).toEqual([PANE])
})
test('di sprechi e persone non resta niente', async () => {
  await leggi('sprechi', 'anna', () => Promise.resolve([]))
  await leggi('frigorifero', 'anna', () => Promise.resolve({ nome: 'Casa' }))
  expect(Object.keys(localStorage)).toEqual([CHIAVE_UTENTE])
})
test('ciò che si vede prima che il server confermi non si conserva', async () => {
  await leggi('articoli', 'anna', () => Promise.resolve([LATTE]))
  richieste.setQueryData(['articoli', 'anna'], [])
  expect(leggiCopia('anna', 'articoli')?.dati).toEqual([LATTE])
})
test('un altro account non vede la copia, nemmeno se è rimasta', () => {
  salvaCopia('anna', 'articoli', [LATTE], IERI)
  expect(leggiCopia('bruno', 'articoli')).toBeNull()
  caricaCopia('bruno')
  expect(richieste.getQueryData(['articoli', 'bruno'])).toBeUndefined()
})
test('una lettura che arriva dopo l\'uscita non lascia niente', () => {
  cancellaCopiaLocale()
  salvaCopia('anna', 'articoli', [LATTE], IERI)
  expect(localStorage.length).toBe(0)
})
test('con l\'uscita, anche forzata da un altro dispositivo, la copia sparisce', () => {
  salvaCopia('anna', 'articoli', [LATTE], IERI)
  cancellaCopiaLocale('anna')
  expect(leggiCopia('anna', 'articoli')).toBeNull()
})
test('cambiato frigo si cancella solo la copia', () => {
  salvaCopia('anna', 'articoli', [LATTE], IERI)
  cancellaCopia()
  expect(Object.keys(localStorage)).toEqual([CHIAVE_UTENTE])
})
test.each(['', '{', 'null', '{"utente":"anna"}', '{"utente":"anna","quando":1,"dati":[{"id":1}]}'])('copia rovinata o di un\'altra versione (%s): come se non ci fosse', (scritto) => {
  localStorage.setItem('frigo4.copia.articoli', scritto)
  expect(() => { caricaCopia('anna') }).not.toThrow()
  expect(richieste.getQueryData(['articoli', 'anna'])).toBeUndefined()
})
test('senza spazio l\'app va avanti', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('pieno', 'QuotaExceededError') })
  expect(() => { salvaCopia('anna', 'articoli', [LATTE], IERI) }).not.toThrow()
})
test('la copia non prende il posto di dati già letti', async () => {
  salvaCopia('anna', 'articoli', [], IERI)
  await leggi('articoli', 'anna', () => Promise.resolve([LATTE]))
  localStorage.setItem('frigo4.copia.articoli', JSON.stringify({ utente: 'anna', quando: IERI, dati: [] }))
  caricaCopia('anna')
  expect(richieste.getQueryData(['articoli', 'anna'])).toEqual([LATTE])
})

const RETE = new ErroreDati('rete')
const lettura = (x: object) => renderHook(() => useStato({ data: undefined, error: null, dataUpdatedAt: Date.now() + 1000, isFetching: false, ...x })).result
test('stato: appena letti sono "pronti", quelli della copia "vecchi" finché non arrivano i nuovi', () => {
  expect(lettura({ data: [] }).current).toEqual({ stato: 'pronto', errore: null })
  expect(lettura({ data: [], dataUpdatedAt: IERI, isFetching: true }).current).toEqual({ stato: 'vecchio', errore: null })
  expect(lettura({ data: [], error: RETE }).current).toEqual({ stato: 'vecchio', errore: RETE })
  expect(lettura({ isFetching: true }).current).toEqual({ stato: 'attesa', errore: null })
  expect(lettura({ isFetching: true, error: RETE }).current).toEqual({ stato: 'attesa', errore: null })
  expect(lettura({ error: RETE }).current).toEqual({ stato: 'errore', errore: RETE })
})
test('senza rete lo si dice subito, senza aspettare che la lettura si arrenda', () => {
  const pieno = lettura({ data: [] }), vuoto = lettura({ isFetching: true })
  rete(false)
  expect(pieno.current).toMatchObject({ stato: 'vecchio', errore: { tipo: 'rete' } })
  expect(vuoto.current).toMatchObject({ stato: 'errore', errore: { tipo: 'rete' } })
  rete(true)
  expect(pieno.current.stato).toBe('pronto')
})
test('se il browser dice "senza rete" ma una lettura riesce, vale la lettura; se poi fallisce si ricrede', async () => {
  const { result } = renderHook(() => useSenzaRete())
  rete(false)
  expect(result.current).toBe(true)
  await act(() => leggi('articoli', 'anna', () => Promise.resolve([LATTE])))
  expect(result.current).toBe(false)
  await act(() => leggi('articoli', 'anna', () => Promise.reject(new ErroreDati('rete'))))
  expect(result.current).toBe(true)
})
