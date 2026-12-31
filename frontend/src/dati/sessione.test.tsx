import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, type Mock, test, vi } from 'vitest'
import { CHIAVE_SESSIONE, CHIAVE_UTENTE, leggiCopia, salvaCopia } from './copia.ts'
import { richieste } from './richieste.ts'
import { esci, ProviderSessione, useSessione } from './sessione.tsx'

type Ascolto = (evento: string, sessione: unknown) => void
const auth = vi.hoisted(() => ({ ascolta: new Set<unknown>(), signOut: vi.fn() as Mock }))
vi.mock('./supabase.ts', () => ({ supabase: { auth: {
  onAuthStateChange: (f: unknown) => { auth.ascolta.add(f); return { data: { subscription: { unsubscribe: () => { auth.ascolta.delete(f) } } } } },
  getUser: () => Promise.resolve({ data: {}, error: null }), signOut: auth.signOut,
} } }))
const di = (evento: string, s: unknown) => { act(() => { for (const f of [...auth.ascolta]) (f as Ascolto)(evento, s) }) }
const ANNA = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'anna', email: 'anna@example.com', user_metadata: { nome: 'Anna' } } }
const DENTRO = { stato: 'dentro', utente: { id: 'anna', email: 'anna@example.com', nome: 'Anna' } }
const apri = () => renderHook(() => useSessione(), { wrapper: ProviderSessione }).result
const eraDentro = () => { localStorage.setItem(CHIAVE_SESSIONE, JSON.stringify(ANNA)); localStorage.setItem(CHIAVE_UTENTE, 'anna') }

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); auth.ascolta.clear(); auth.signOut.mockReset(); richieste.clear() })

test('chi era dentro ritrova subito il frigo, con la copia, anche se il server non risponde', () => {
  eraDentro()
  salvaCopia('anna', 'spesa', [], 5)
  const s = apri()
  expect(s.current).toEqual(DENTRO)
  expect(richieste.getQueryState(['spesa', 'anna'])?.dataUpdatedAt).toBe(5)
  // Accesso scaduto e niente rete: Supabase dice "nessuna sessione", ma non è uscito nessuno.
  di('INITIAL_SESSION', null)
  expect(s.current).toEqual(DENTRO)
  expect(leggiCopia('anna', 'spesa')).not.toBeNull()
})
test('se il server rifiuta l\'accesso si esce e la copia sparisce', () => {
  eraDentro()
  salvaCopia('anna', 'spesa', [], 5)
  const s = apri()
  localStorage.removeItem(CHIAVE_SESSIONE)
  di('SIGNED_OUT', null)
  di('INITIAL_SESSION', null)
  expect(s.current).toEqual({ stato: 'fuori', utente: null })
  expect(leggiCopia('anna', 'spesa')).toBeNull()
  expect(richieste.getQueryData(['spesa', 'anna'])).toBeUndefined()
})
test.each([null, 'x', '{}', '{"user":{}}'])('senza un accesso leggibile (%s) si aspetta, poi si è fuori', (scritto) => {
  if (scritto !== null) localStorage.setItem(CHIAVE_SESSIONE, scritto)
  const s = apri()
  expect(s.current.stato).toBe('attesa')
  di('INITIAL_SESSION', null)
  expect(s.current.stato).toBe('fuori')
})
test('"Esci" con l\'accesso scaduto e senza rete: non si aspetta mezzo minuto', async () => {
  eraDentro()
  salvaCopia('anna', 'spesa', [], 5)
  const s = apri()
  auth.signOut.mockReturnValue(new Promise(() => undefined))
  vi.useFakeTimers()
  const uscita = esci('qui')
  await act(() => vi.advanceTimersByTimeAsync(2_000))
  expect(await uscita).toBeNull()
  vi.useRealTimers()
  await waitFor(() => { expect(s.current.stato).toBe('fuori') })
  expect(localStorage.length).toBe(0)
})
test.each([null, 'bruno'])('all\'apertura la copia di un altro (%s) sparisce subito, e le letture già partite non si buttano', (prima) => {
  eraDentro()
  if (prima === null) localStorage.removeItem(CHIAVE_UTENTE)
  else localStorage.setItem(CHIAVE_UTENTE, prima)
  localStorage.setItem('frigo4.copia.spesa', JSON.stringify({ utente: 'bruno', quando: 5, dati: [] }))
  apri()
  expect(localStorage.getItem('frigo4.copia.spesa')).toBeNull()
  richieste.setQueryData(['spesa', 'anna'], [])
  di('INITIAL_SESSION', ANNA)
  expect(richieste.getQueryData(['spesa', 'anna'])).toEqual([])
  expect(localStorage.getItem(CHIAVE_UTENTE)).toBe('anna')
})
