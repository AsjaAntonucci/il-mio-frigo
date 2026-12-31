import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { Porta } from '@/schermate/accesso/Porta.tsx'
import { Guscio } from './Guscio.tsx'
import { Intestazione } from './Intestazione.tsx'

const finta = vi.hoisted(() => ({ pronta: false, aggiorna: vi.fn(), ascolti: new Set<() => void>() }))
const ascolta = (f: () => void) => { finta.ascolti.add(f); return () => { finta.ascolti.delete(f) } }
vi.mock('@/lib/versione.ts', () => ({ useVersioneNuova: () => ({ aggiorna: finta.aggiorna, pronta: useSyncExternalStore(ascolta, () => finta.pronta) }) }))
beforeEach(() => { finta.pronta = false; finta.aggiorna.mockClear() })
const riquadro = (c: HTMLElement) => c.querySelector('.versione')

test.each([
  ['nell\'app', <Guscio key="g"><Intestazione titolo="Frigo" /></Guscio>],
  ['sulla porta', <Porta key="p"><h1>Apri il tuo frigo</h1></Porta>],
])('%s: riquadro annunciato, vuoto finché non serve, poi avviso e "Aggiorna"', async (_, schermata) => {
  const { container } = render(<MemoryRouter>{schermata}</MemoryRouter>)
  const prima = riquadro(container)
  expect([prima?.getAttribute('aria-live'), prima?.getAttribute('aria-atomic'), prima?.childNodes.length]).toEqual(['polite', 'true', 0])
  act(() => { finta.pronta = true; for (const f of finta.ascolti) f() })
  // Lo stesso elemento di prima: se nascesse insieme al testo, chi ascolta lo schermo potrebbe non sentirlo.
  expect(riquadro(container)).toBe(prima)
  expect(prima?.textContent).toBe('È disponibile una versione nuovaAggiorna')
  const b = screen.getByRole('button', { name: 'Aggiorna' })
  expect(b.dataset['tipo']).toBe('modifica')
  await userEvent.click(b)
  expect(finta.aggiorna).toHaveBeenCalledOnce()
})
test('nell\'app sta in cima al contenuto, prima della fascia verde', () => {
  finta.pronta = true
  render(<MemoryRouter><Guscio><Intestazione titolo="Frigo" /></Guscio></MemoryRouter>)
  expect(screen.getByRole('main').firstElementChild?.className).toBe('versione')
})
