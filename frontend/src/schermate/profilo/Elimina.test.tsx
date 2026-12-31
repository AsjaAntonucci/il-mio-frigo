import { AuthApiError } from '@supabase/supabase-js'
import { onlineManager } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { eliminaAccount, verificaPassword } from '@/dati/account.ts'
import { ErroreDati } from '@/dati/errori.ts'
import { type Frigorifero, useFrigorifero } from '@/dati/frigorifero.ts'
import { ProviderSessione } from '@/dati/sessione.tsx'
import { Elimina } from './Elimina.tsx'

const antibot = vi.hoisted(() => ({ emetti: () => {} }))
vi.mock('@/dati/account.ts', () => ({ verificaPassword: vi.fn(), cambiaPassword: vi.fn(), eliminaAccount: vi.fn() }))
vi.mock('@/dati/frigorifero.ts', () => ({ useFrigorifero: vi.fn() }))
vi.mock('@/dati/turnstile.ts', () => ({
  caricaTurnstile: () => Promise.resolve({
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

const verifica = vi.mocked(verificaPassword), elimina = vi.mocked(eliminaAccount), leggi = vi.mocked(useFrigorifero)
const conPersone = (...altri: string[]) => {
  const frigo: Frigorifero = { nome: 'Il mio frigo', mio: true, persone: ['Anna', ...altri].map((nome, i) => ({ id: `u${i + 1}`, nome, proprietario: i === 0, io: i === 0 })) }
  leggi.mockReturnValue({ frigo, errore: null, riprova: () => {} })
}
beforeEach(() => {
  onlineManager.setOnline(true)
  verifica.mockReset().mockResolvedValue()
  elimina.mockReset().mockResolvedValue('ok')
  conPersone()
})

function apri() {
  const user = userEvent.setup()
  render(
    <StrictMode><ProviderSessione><ProviderMessaggio><MemoryRouter initialEntries={['/profilo/elimina']}><Routes>
      <Route path="/profilo/elimina" element={<Elimina />} />
      <Route path="/profilo" element={<h1>Pagina profilo</h1>} />
    </Routes></MemoryRouter></ProviderMessaggio></ProviderSessione></StrictMode>,
  )
  return user
}
const campo = () => screen.getByLabelText<HTMLInputElement>('Password')
const bottone = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Elimina account' })
async function invia(user: ReturnType<typeof apri>) {
  await user.type(campo(), 'segreta')
  await user.click(bottone())
}
const testo = () => document.body.textContent

test('da soli: sparisce anche il frigo', () => {
  apri()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Elimina account')
  expect(testo()).toContain('Spariscono per sempre il tuo account e il tuo frigo con tutto ciò che contiene.')
  expect(testo()).toContain('Se vuoi una copia dei tuoi dati, prima scaricala dal profilo.')
  expect(screen.getByText('Serve per essere sicuri che sei tu.')).toBeTruthy()
  expect(campo().autocomplete).toBe('current-password')
  expect(bottone().type).toBe('submit')
  expect(bottone().dataset['tipo']).toBe('elimina')
  expect(screen.getByRole('link', { name: 'Annulla' }).getAttribute('href')).toBe('/profilo')
})
test.each([
  [['Bruno'], 'Bruno'],
  [['Bruno', 'Carla'], 'Bruno e Carla'],
  [['Bruno', 'Carla', 'Dario'], 'Bruno, Carla e Dario'],
])('con altri (%j): dice a chi resta', (altri, frase) => {
  conPersone(...altri)
  apri()
  expect(testo()).toContain(`Sparisce per sempre il tuo account. Il frigo resta a ${frase} con tutti i prodotti.`)
})
test.each([['in lettura', null], ['con errore', new ErroreDati('rete')]])('frigo %s: non si promette niente', (_caso, errore) => {
  leggi.mockReturnValue({ frigo: undefined, errore, riprova: () => {} })
  apri()
  expect(testo()).toContain('Sparisce per sempre il tuo account. Se nel frigo ci sei solo tu sparisce anche quello, con tutto ciò che contiene; altrimenti resta agli altri.')
})
test('senza password non succede niente', async () => {
  const user = apri()
  await user.click(bottone())
  expect(await screen.findByText('Scrivi la password')).toBeTruthy()
  expect(verifica).not.toHaveBeenCalled()
})
test('riuscito: verifica, elimina e avvisa', async () => {
  const user = apri()
  await invia(user)
  expect(await screen.findByText('Account eliminato')).toBeTruthy()
  expect(verifica).toHaveBeenCalledWith('anna@esempio.it', 'segreta', 'gettone')
  expect(elimina).toHaveBeenCalledOnce()
})
test('password sbagliata: errore sul campo, con il fuoco, e niente eliminazione', async () => {
  verifica.mockRejectedValueOnce(new AuthApiError('server text', 400, 'invalid_credentials'))
  const user = apri()
  await invia(user)
  expect(await screen.findByText('Password non corretta. Se non la ricordi, esci dall\'account e in Accedi tocca "Password dimenticata".')).toBeTruthy()
  expect(document.activeElement).toBe(campo())
  expect(elimina).not.toHaveBeenCalled()
})
test('accesso vecchio: errore, poi si riprova', async () => {
  elimina.mockResolvedValueOnce('accesso_vecchio')
  const user = apri()
  await invia(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe("Non sono riuscito a verificare l'accesso. Riprova.") })
  await user.click(bottone())
  expect(await screen.findByText('Account eliminato')).toBeTruthy()
})
test('senza rete: la frase dell\'app, poi si riprova', async () => {
  elimina.mockRejectedValueOnce(new ErroreDati('rete'))
  const user = apri()
  await invia(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe('Non riesco a collegarmi. Controlla la rete e riprova.') })
  expect(screen.queryByText('Account eliminato')).toBeNull()
})
test('in corso non riparte', async () => {
  elimina.mockReturnValue(new Promise(() => {}))
  const user = apri()
  await invia(user)
  await user.dblClick(await screen.findByRole('button', { name: 'Un momento…' }))
  await user.type(campo(), '{Enter}')
  expect(elimina).toHaveBeenCalledOnce()
  expect(verifica).toHaveBeenCalledOnce()
})
test('annullato mentre si controlla la password: l\'account resta', async () => {
  let finita = () => {}
  verifica.mockReturnValue(new Promise<void>((ecco) => { finita = ecco }))
  const user = apri()
  await invia(user)
  await user.click(screen.getByRole('link', { name: 'Annulla' }))
  await act(async () => { finita(); await Promise.resolve() })
  expect(elimina).not.toHaveBeenCalled()
})
test('senza rete il pulsante si spegne e si può sempre annullare', () => {
  apri()
  act(() => { onlineManager.setOnline(false) })
  expect(bottone().disabled).toBe(true)
  expect(screen.getByText('Manca la rete: aspetta che torni.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Annulla' })).toBeTruthy()
})
