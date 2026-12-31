import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ModuloAccesso } from './ModuloAccesso.tsx'
import type { Controllo } from './useControllo.ts'

const CONTROLLO: Controllo = { riquadro: vi.fn(), fallito: false, chiedi: () => Promise.resolve('x'), riprova: vi.fn() }
const mostra = (altro: { scelta?: '/accedi' } = { scelta: '/accedi' }) => render(
  <MemoryRouter><ModuloAccesso titolo="Apri il tuo frigo" {...altro} azione="Accedi" inCorso={false} controllo={CONTROLLO} onInvia={vi.fn()}><input aria-label="Email" /></ModuloAccesso></MemoryRouter>,
)
const vecchia = () => screen.queryByRole('link', { name: 'Apri la versione 3.1' })
afterEach(() => { vi.unstubAllEnvs(); localStorage.clear() })

test("finché l'archivio non è pronto non si chiedono dati che non servono, e si può aprire la 3.1", () => {
  vi.stubEnv('VITE_ACCOUNT', 'no')
  mostra()
  expect(screen.getByText(/account non sono ancora attivi/)).not.toBeNull()
  expect(screen.queryByLabelText('Email')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Accedi' })).toBeNull()
  expect(vecchia()?.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}v3/`)
})
test('con gli account attivi si accede anche senza anti-bot, e chi non ha la 3.1 non ne sente parlare', () => {
  vi.stubEnv('VITE_ACCOUNT', 'si')
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', '')
  mostra()
  expect(screen.getByRole('button', { name: 'Accedi' })).not.toBeNull()
  expect(vecchia()).toBeNull()
})
test('chi ha i prodotti nella 3.1 su questo dispositivo sa dove trovarli', () => {
  vi.stubEnv('VITE_ACCOUNT', 'si')
  localStorage.setItem('frigo-v1', '{}')
  mostra()
  expect(screen.getByRole('button', { name: 'Accedi' })).not.toBeNull()
  expect(vecchia()).not.toBeNull()
})
test('non nelle altre pagine, come il recupero della password', () => {
  vi.stubEnv('VITE_ACCOUNT', 'si')
  localStorage.setItem('frigo-v1', '{}')
  mostra({})
  expect(vecchia()).toBeNull()
})
