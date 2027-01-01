import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ModuloAccesso } from './ModuloAccesso.tsx'
import type { Controllo } from './useControllo.ts'

const CONTROLLO: Controllo = { riquadro: vi.fn(), fallito: false, chiedi: () => Promise.resolve('x'), riprova: vi.fn() }
const mostra = () => render(
  <MemoryRouter><ModuloAccesso titolo="Apri il tuo frigo" scelta="/accedi" azione="Accedi" inCorso={false} controllo={CONTROLLO} onInvia={vi.fn()}><input aria-label="Email" /></ModuloAccesso></MemoryRouter>,
)
afterEach(() => { vi.unstubAllEnvs(); localStorage.clear() })

test('con gli account chiusi non si chiedono dati che non servono', () => {
  vi.stubEnv('VITE_ACCOUNT', 'no')
  mostra()
  expect(screen.getByText(/account non sono attivi/)).not.toBeNull()
  expect(screen.queryByLabelText('Email')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Accedi' })).toBeNull()
})
test('con gli account attivi si accede anche senza anti-bot', () => {
  vi.stubEnv('VITE_ACCOUNT', 'si')
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', '')
  mostra()
  expect(screen.getByRole('button', { name: 'Accedi' })).not.toBeNull()
})
test.each(['si', 'no'])('la 3.1 non si nomina, nemmeno a chi ne ha ancora i prodotti (account: %s)', (account) => {
  vi.stubEnv('VITE_ACCOUNT', account)
  localStorage.setItem('frigo-v1', '{}')
  mostra()
  expect(document.body.textContent).not.toContain('3.1')
  expect(document.querySelector('a[href*="v3/"]')).toBeNull()
})
