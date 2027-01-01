import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, type Mock, test, vi } from 'vitest'
import { App } from './App.tsx'
import { ricordaInvito } from './dati/invito.ts'
import { richieste } from './dati/richieste.ts'
import { NuovaPassword } from './schermate/accesso/NuovaPassword.tsx'

type Ascolto = (evento: string, sessione: unknown) => void
interface Rete { ascolta: Set<Ascolto>; sessione: unknown; tabelle: Record<string, unknown[]>; verifyOtp: Mock; updateUser: Mock }
const rete = vi.hoisted((): Rete => ({ ascolta: new Set(), sessione: null, tabelle: {}, verifyOtp: vi.fn(), updateUser: vi.fn() }))
vi.mock('@/dati/turnstile.ts', () => ({ caricaTurnstile: () => Promise.resolve({ render: () => 'id', reset: () => {}, remove: () => {} }) }))
vi.mock('@/dati/supabase.ts', () => {
  // Ogni richiesta, comunque sia composta, risponde con le righe della sua tabella.
  const richiesta = (dati: unknown[], una = false): unknown => new Proxy({}, {
    get: (_, nome) => nome === 'then'
      ? (si: (r: unknown) => void) => { si({ data: una ? dati[0] : dati, error: null, status: 200 }) }
      : () => richiesta(dati, una || nome === 'single'),
  })
  return {
    supabase: {
      auth: {
        onAuthStateChange: (f: Ascolto) => { rete.ascolta.add(f); f('INITIAL_SESSION', rete.sessione); return { data: { subscription: { unsubscribe: () => { rete.ascolta.delete(f) } } } } },
        getUser: () => Promise.resolve({ data: {}, error: null }), getSession: () => Promise.resolve({ data: { session: rete.sessione }, error: null }),
        verifyOtp: rete.verifyOtp, updateUser: rete.updateUser, signOut: () => Promise.resolve({ error: null }),
      },
      from: (tabella: string) => richiesta(rete.tabelle[tabella] ?? []),
      rpc: () => richiesta([{ esito: 'scaduto' }], true),
    },
  }
})

const sessione = (id: string, nome: string) => ({ user: { id, email: `${id}@esempio.it`, user_metadata: { nome } } })
const ANNA = sessione('anna', 'Anna'), BRUNO = sessione('bruno', 'Bruno')
/** Un'altra scheda dello stesso browser ha cambiato la sessione. */
const cambia = (evento: string, nuova: unknown) => { act(() => { rete.sessione = nuova; for (const f of [...rete.ascolta]) f(evento, nuova) }) }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  rete.ascolta.clear()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('scrollTo', () => {})
  Element.prototype.scrollTo = () => {}
  rete.tabelle = {
    frigorifero: [{ nome: 'Il mio frigo' }],
    profilo: [{ utente: 'anna', nome: 'Anna' }, { utente: 'bruno', nome: 'Bruno' }, { utente: 'carla', nome: 'Carla' }],
    membro: [{ utente: 'anna', ruolo: 'proprietario' }, { utente: 'carla', ruolo: 'membro' }],
  }
})
function apri(chi: unknown, dove: string) {
  rete.sessione = chi
  if (chi) localStorage.setItem('frigo4.sessione', 'x')
  location.hash = dove
  render(<App />)
  return userEvent.setup()
}

test('se in un\'altra scheda entra un\'altra persona, ciò che stava scrivendo la prima sparisce', async () => {
  const user = apri(ANNA, '#/aggiungi/mano')
  await user.type(await screen.findByLabelText('Nome'), 'Regalo per Bruno')
  cambia('SIGNED_IN', BRUNO)
  await waitFor(() => { expect(screen.queryByDisplayValue('Regalo per Bruno')).toBeNull() })
  expect(sessionStorage.getItem('frigo4.bozza') ?? '').not.toContain('Regalo')
})
test('quando entra dall\'altra scheda ha già scritto il suo nome: la memoria della prima sparisce lo stesso', async () => {
  const user = apri(ANNA, '#/aggiungi/mano')
  await user.type(await screen.findByLabelText('Nome'), 'Regalo per Bruno')
  richieste.setQueryData(['spesa', 'anna'], [{ id: 'L', nome: 'Latte', categoria: 'latte', comprata: false }])
  localStorage.setItem('frigo4.utente', 'bruno')
  cambia('SIGNED_IN', BRUNO)
  await waitFor(() => { expect(screen.queryByDisplayValue('Regalo per Bruno')).toBeNull() })
  expect(richieste.getQueryData(['spesa', 'anna'])).toBeUndefined()
  expect(sessionStorage.getItem('frigo4.bozza') ?? '').not.toContain('Regalo')
  expect(localStorage.getItem('frigo4.utente')).toBe('bruno')
})
test('se in un\'altra scheda entra un\'altra persona, una domanda già aperta si chiude: non deve agire per lei', async () => {
  const user = apri(ANNA, '#/profilo')
  await user.click(await screen.findByRole('button', { name: 'Esci dal frigo' }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  cambia('SIGNED_IN', BRUNO)
  await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
})
test('la stessa persona che rinnova l\'accesso non perde ciò che scrive', async () => {
  const user = apri(ANNA, '#/aggiungi/mano')
  await user.type(await screen.findByLabelText('Nome'), 'Latte')
  cambia('TOKEN_REFRESHED', { ...ANNA })
  expect(screen.getByDisplayValue('Latte')).toBeTruthy()
})
test('password dimenticata con un invito in sospeso: si va all\'invito anche se la prima scheda è rimasta aperta', async () => {
  const user = apri(null, '#/recupera')
  ricordaInvito('a'.repeat(64))
  await screen.findByRole('heading', { name: 'Password dimenticata' })
  // Verificato il codice entra anche la prima scheda, che apre l'invito e ne cancella il ricordo.
  rete.verifyOtp.mockImplementation(() => { cambia('PASSWORD_RECOVERY', BRUNO); return Promise.resolve({ error: null }) })
  rete.updateUser.mockImplementation(async () => { await waitFor(() => { expect(localStorage.getItem('frigo4.invito')).toBeNull() }); return { error: null } })
  const { container } = render(
    <MemoryRouter initialEntries={['/nuova-password?token_hash=x']}>
      <Routes>
        <Route path="/nuova-password" element={<NuovaPassword />} />
        <Route path="/" element={<p>Arrivo al frigo</p>} />
        <Route path="/invito/:codice" element={<p>Arrivo all'invito</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await user.type(within(container).getByLabelText('Nuova password'), 'nuova-password-1')
  await user.click(within(container).getByRole('button', { name: 'Salva password' }))
  await waitFor(() => { expect(container.textContent).toContain('Arrivo') })
  expect(container.textContent).toBe("Arrivo all'invito")
})
