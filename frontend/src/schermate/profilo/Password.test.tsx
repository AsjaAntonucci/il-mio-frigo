import { AuthApiError } from '@supabase/supabase-js'
import { onlineManager } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { cambiaPassword, verificaPassword } from '@/dati/account.ts'
import { ProviderSessione } from '@/dati/sessione.tsx'
import { Password } from './Password.tsx'

const antibot = vi.hoisted(() => ({ rotto: false, emetti: () => {} }))
vi.mock('@/dati/account.ts', () => ({ verificaPassword: vi.fn(), cambiaPassword: vi.fn(), eliminaAccount: vi.fn() }))
vi.mock('@/dati/turnstile.ts', () => ({
  caricaTurnstile: () => antibot.rotto ? Promise.reject(new Error('no')) : Promise.resolve({
    render: (_d: unknown, o: { callback: (g: string) => void }) => { antibot.emetti = () => { o.callback('gettone') }; antibot.emetti(); return 'id' },
    // Come quello vero: azzerato, ne prepara un altro.
    reset: () => { antibot.emetti() }, remove: () => {},
  }),
}))
vi.mock('@/dati/supabase.ts', () => ({
  supabase: { auth: {
    onAuthStateChange: (f: (e: string, s: unknown) => void) => {
      f('INITIAL_SESSION', { user: { id: 'u1', email: 'anna@esempio.it', user_metadata: { nome: 'Anna' } } })
      return { data: { subscription: { unsubscribe: () => {} } } }
    },
    getUser: () => Promise.resolve({ error: null }),
  } },
}))

const verifica = vi.mocked(verificaPassword), cambia = vi.mocked(cambiaPassword)
const rifiuto = (code: string) => new AuthApiError('server text', 400, code)
beforeEach(() => {
  antibot.rotto = false
  onlineManager.setOnline(true)
  verifica.mockReset().mockResolvedValue()
  cambia.mockReset().mockResolvedValue()
})

function apri() {
  const user = userEvent.setup()
  render(
    <StrictMode><ProviderSessione><ProviderMessaggio><MemoryRouter initialEntries={['/profilo/password']}><Routes>
      <Route path="/profilo/password" element={<Password />} />
      <Route path="/profilo" element={<h1>Pagina profilo</h1>} />
    </Routes></MemoryRouter></ProviderMessaggio></ProviderSessione></StrictMode>,
  )
  return user
}
const attuale = () => screen.getByLabelText<HTMLInputElement>('Password attuale')
const nuova = () => screen.getByLabelText<HTMLInputElement>('Nuova password')
const salva = () => screen.getByRole('button', { name: 'Salva password' })
async function compila(user: ReturnType<typeof apri>, vecchia = 'vecchia-password', scelta = 'nuova-password') {
  if (vecchia) await user.type(attuale(), vecchia)
  if (scelta) await user.type(nuova(), scelta)
  await user.click(salva())
}

test('la pagina: campi, spiegazioni, ritorno al profilo e email nascosta per i gestori di password', () => {
  apri()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cambia password')
  expect(screen.getByRole('link', { name: 'Profilo' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Annulla' }).getAttribute('href')).toBe('/profilo')
  expect(screen.getByText('Gli altri dispositivi dovranno accedere di nuovo.')).toBeTruthy()
  expect(screen.getByText('Almeno 10 caratteri.')).toBeTruthy()
  expect(attuale().autocomplete).toBe('current-password')
  expect(nuova().autocomplete).toBe('new-password')
  const email = document.querySelector<HTMLInputElement>('input[autocomplete="username"]')
  expect(email?.value).toBe('anna@esempio.it')
  expect(email?.readOnly).toBe(true)
  expect(email?.tabIndex).toBe(-1)
})
test('campi vuoti o password corta: niente rete', async () => {
  const user = apri()
  await compila(user, '', 'corta')
  expect(await screen.findByText('Scrivi la password attuale')).toBeTruthy()
  expect(screen.getByText('Usa almeno 10 caratteri')).toBeTruthy()
  expect(verifica).not.toHaveBeenCalled()
})
test('riuscito: prima verifica, poi cambia, torna al profilo e lo dice', async () => {
  const user = apri()
  await compila(user)
  expect(await screen.findByRole('heading', { name: 'Pagina profilo' })).toBeTruthy()
  expect(screen.getByText('Password cambiata')).toBeTruthy()
  expect(verifica).toHaveBeenCalledWith('anna@esempio.it', 'vecchia-password', 'gettone')
  expect(cambia).toHaveBeenCalledWith('nuova-password')
})
test('password attuale sbagliata: errore sul campo, con il fuoco, e si riprova', async () => {
  verifica.mockRejectedValueOnce(rifiuto('invalid_credentials'))
  const user = apri()
  await compila(user)
  expect(await screen.findByText('Password non corretta. Se non la ricordi, esci dall\'account e in Accedi tocca "Password dimenticata".')).toBeTruthy()
  expect(attuale().getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(attuale())
  expect(cambia).not.toHaveBeenCalled()
  await user.click(salva())
  expect(await screen.findByRole('heading', { name: 'Pagina profilo' })).toBeTruthy()
})
test.each([
  ['weak_password', "Questa password è troppo facile da indovinare. Scegline un'altra."],
  ['same_password', 'Scegli una password diversa da quella di prima.'],
])('nuova password rifiutata (%s): errore sul suo campo, poi si riprova', async (code, frase) => {
  cambia.mockRejectedValueOnce(rifiuto(code))
  const user = apri()
  await compila(user)
  expect(await screen.findByText(frase)).toBeTruthy()
  expect(nuova().getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(nuova())
  await user.click(salva())
  expect(await screen.findByRole('heading', { name: 'Pagina profilo' })).toBeTruthy()
})
test('altro errore: si legge in un avviso, senza testo del server', async () => {
  verifica.mockRejectedValueOnce(rifiuto('over_request_rate_limit'))
  const user = apri()
  await compila(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe('Troppi tentativi. Aspetta qualche minuto e riprova.') })
  expect(screen.queryByText('server text')).toBeNull()
})
test('in corso il pulsante lo dice e non riparte', async () => {
  let finita = () => {}
  verifica.mockReturnValue(new Promise<void>((ecco) => { finita = ecco }))
  const user = apri()
  await compila(user)
  const attesa = await screen.findByRole('button', { name: 'Un momento…' })
  await user.dblClick(attesa)
  await user.type(nuova(), '{Enter}')
  expect(verifica).toHaveBeenCalledOnce()
  expect(document.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
  await act(async () => { finita(); await Promise.resolve() })
  expect(cambia).toHaveBeenCalledOnce()
})
test('annullato mentre si aspetta: la password non si cambia', async () => {
  let finita = () => {}
  verifica.mockReturnValue(new Promise<void>((ecco) => { finita = ecco }))
  const user = apri()
  await compila(user)
  await user.click(screen.getByRole('link', { name: 'Annulla' }))
  await act(async () => { finita(); await Promise.resolve() })
  expect(cambia).not.toHaveBeenCalled()
})
test('uscita dalla pagina a cambio già partito: si avvisa senza riportare al profilo', async () => {
  let finito = () => {}
  cambia.mockReturnValue(new Promise<void>((ecco) => { finito = ecco }))
  const user = apri()
  await compila(user)
  await waitFor(() => { expect(cambia).toHaveBeenCalled() })
  await user.click(screen.getByRole('link', { name: 'Annulla' }))
  await act(async () => { finito(); await Promise.resolve() })
  expect(screen.getByText('Password cambiata')).toBeTruthy()
})
test('anti-bot non caricato: avviso e Riprova, che non invia il modulo', async () => {
  antibot.rotto = true
  const user = apri()
  const riprova = await screen.findByRole('button', { name: 'Riprova' })
  expect(screen.getByRole('alert').textContent).toContain('Il controllo anti-bot non si è caricato.')
  antibot.rotto = false
  await user.click(riprova)
  expect(await screen.findByRole('button', { name: 'Salva password' })).toBeTruthy()
  expect(screen.queryByText('Scrivi la password attuale')).toBeNull()
})
test('senza rete basta il motivo della barra; quando torna il controllo riparte da solo', async () => {
  onlineManager.setOnline(false)
  antibot.rotto = true
  const user = apri()
  await act(() => new Promise((fine) => { setTimeout(fine, 0) }))
  expect(screen.getByText('Manca la rete: aspetta che torni.')).toBeTruthy()
  expect(screen.queryByText(/anti-bot/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Salva password' }).disabled).toBe(true)
  await user.type(attuale(), 'vecchia-password')
  await user.type(nuova(), 'nuova-password{Enter}')
  expect(verifica).not.toHaveBeenCalled()
  antibot.rotto = false
  act(() => { onlineManager.setOnline(true) })
  expect(screen.queryByText(/anti-bot/)).toBeNull()
  await user.click(salva())
  expect(await screen.findByRole('heading', { name: 'Pagina profilo' })).toBeTruthy()
})
