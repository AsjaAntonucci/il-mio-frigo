import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { CHIAVE_INVITO } from '@/dati/copia.ts'
import { ErroreDati } from '@/dati/errori.ts'
import { type Anteprima, entraNelFrigo, guardaInvito, type Ingresso } from '@/dati/frigorifero.ts'
import { ricordaInvito } from '@/dati/invito.ts'
import { ProviderSessione } from '@/dati/sessione.tsx'
import { Invito } from './Invito.tsx'

const rete = vi.hoisted((): { sessione: unknown } => ({ sessione: undefined }))
vi.mock('@/dati/supabase.ts', () => ({
  supabase: {
    auth: {
      // undefined: la sessione non è ancora stata letta.
      onAuthStateChange: (ascolta: (evento: string, s: unknown) => void) => {
        if (rete.sessione !== undefined) ascolta('INITIAL_SESSION', rete.sessione)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
      getUser: () => Promise.resolve({ error: null }),
    },
  },
}))
vi.mock('@/dati/frigorifero.ts', async (originale) => ({ ...(await originale<object>()), guardaInvito: vi.fn(), entraNelFrigo: vi.fn() }))

const CODICE = 'a'.repeat(64), ALTRO = 'b'.repeat(64)
const DENTRO = { user: { id: 'u1', email: 'bruno@esempio.it', user_metadata: { nome: 'Bruno' } } }
const BUONO = { esito: 'ok', frigorifero: 'Casa al mare', proprietario: 'Anna', prodotti: 2, solo: true } as const
const guarda = vi.mocked(guardaInvito), entra = vi.mocked(entraNelFrigo)

let letture: QueryClient
beforeEach(() => {
  localStorage.clear()
  guarda.mockReset()
  entra.mockReset()
  rete.sessione = DENTRO
  letture = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

function apri(codice = CODICE) {
  const user = userEvent.setup()
  render(
    <StrictMode><QueryClientProvider client={letture}><ProviderSessione><ProviderMessaggio><MemoryRouter initialEntries={[`/invito/${codice}`]}>
      <Link to={`/invito/${ALTRO}`}>altro invito</Link>
      <Routes>
        <Route path="/invito/:codice" element={<Invito />} />
        <Route path="/" element={<p>Il frigo</p>} />
        <Route path="/iscriviti" element={<p>Iscrizione</p>} />
        <Route path="/accedi" element={<p>Accesso</p>} />
      </Routes>
    </MemoryRouter></ProviderMessaggio></ProviderSessione></QueryClientProvider></StrictMode>,
  )
  return user
}
const vede = (a: Anteprima) => { guarda.mockResolvedValue(a) }
const titolo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const premiEntra = async (user: ReturnType<typeof userEvent.setup>) => { await user.click(await screen.findByRole('button', { name: 'Entra' })) }
const inSospeso = <T,>() => {
  let risolvi: (v: T) => void = () => {}
  const promessa = new Promise<T>((r) => { risolvi = r })
  return { promessa, risolvi: (v: T) => act(async () => { risolvi(v); await promessa }) }
}

test('mentre si legge la sessione: un momento', () => {
  rete.sessione = undefined
  apri()
  expect(screen.getByRole('heading', { name: 'Un momento' })).toBeTruthy()
  expect(screen.getByText('Apro l\'invito.')).toBeTruthy()
  expect(guarda).not.toHaveBeenCalled()
})

test('senza account: l\'invito resta sul dispositivo e si può creare l\'account o accedere', async () => {
  rete.sessione = null
  const user = apri()
  expect(await titolo('Ti hanno invitato in un frigo')).toBeTruthy()
  expect(screen.getByText('Crea un account per vedere di chi è ed entrare. Su questo dispositivo l\'invito ti aspetta: dopo l\'iscrizione lo ritrovi.')).toBeTruthy()
  expect(localStorage.getItem(CHIAVE_INVITO)).toContain(CODICE)
  expect(screen.getByRole('link', { name: 'Ho già un account' }).getAttribute('href')).toBe('/accedi')
  await user.click(screen.getByRole('link', { name: 'Crea account' }))
  expect(screen.getByText('Iscrizione')).toBeTruthy()
  expect(guarda).not.toHaveBeenCalled()
})

test('dentro: il ricordo dell\'invito si cancella', async () => {
  ricordaInvito(CODICE)
  vede(BUONO)
  apri()
  await titolo('Entri nel frigo di Anna?')
  expect(localStorage.getItem(CHIAVE_INVITO)).toBeNull()
  expect(guarda).toHaveBeenCalledWith(CODICE)
})

test('in lettura si aspetta; con un errore si riprova', async () => {
  const seconda = inSospeso<Anteprima>()
  guarda.mockRejectedValueOnce(new ErroreDati('rete')).mockReturnValueOnce(seconda.promessa)
  const user = apri()
  expect(screen.getByText('Apro l\'invito.')).toBeTruthy()
  expect(await titolo('Invito')).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe('Non riesco a collegarmi. Controlla la rete e riprova.')
  await user.click(screen.getByRole('button', { name: 'Riprova' }))
  expect(await titolo('Un momento')).toBeTruthy()
  await seconda.risolvi(BUONO)
  expect(await titolo('Entri nel frigo di Anna?')).toBeTruthy()
})

test('invito scaduto', async () => {
  vede({ esito: 'scaduto' })
  const user = apri()
  expect(await titolo('Questo invito non vale più')).toBeTruthy()
  expect(screen.getByText('È scaduto o è già stato usato, oppure il link è incompleto. Un invito vale 24 ore e per una persona sola: chiedine un altro a chi te l\'ha mandato.')).toBeTruthy()
  await user.click(screen.getByRole('link', { name: 'Apri il tuo frigo' }))
  expect(screen.getByText('Il frigo')).toBeTruthy()
})

test.each([
  ['gia_membro', 'Sei già in questo frigo', 'Si chiama Casa al mare.', 'Apri il frigo'],
  ['pieno', 'Il frigo di Anna è al completo', 'Ci sono già 10 persone, il massimo.', 'Apri il tuo frigo'],
] as const)('%s', async (esito, nome, testo, azione) => {
  vede({ ...BUONO, esito })
  apri()
  expect(await titolo(nome)).toBeTruthy()
  expect(screen.getByText(testo)).toBeTruthy()
  expect(screen.getByRole('link', { name: azione }).getAttribute('href')).toBe('/')
})

test('solo con prodotti: si sceglie, e si legge che cosa succede', async () => {
  vede(BUONO)
  entra.mockResolvedValue('ok')
  const user = apri()
  await titolo('Entri nel frigo di Anna?')
  expect(screen.getByText('Si chiama Casa al mare. Chi c\'è dentro vede e cambia gli stessi prodotti e la stessa lista della spesa.')).toBeTruthy()
  expect(screen.getByRole('heading', { level: 2, name: 'Nel tuo frigo hai 2 prodotti' })).toBeTruthy()
  expect(screen.getByRole('group', { name: 'Nel tuo frigo hai 2 prodotti' })).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Porta con me' }).checked).toBe(true)
  expect(screen.getByText('Passano nel frigo di Anna, insieme alla tua lista della spesa e alle tue categorie.')).toBeTruthy()
  expect(screen.getByText('Stai usando l\'account bruno@esempio.it.')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: 'Elimina' }))
  expect(screen.getByText('Prodotti, lista della spesa e categorie si eliminano per sempre.')).toBeTruthy()
  await premiEntra(user)
  expect(entra).toHaveBeenCalledWith(CODICE, false)
})

test('un prodotto solo si dice al singolare, e di partenza si porta', async () => {
  vede({ ...BUONO, prodotti: 1 })
  entra.mockResolvedValue('ok')
  const user = apri()
  expect(await screen.findByRole('heading', { level: 2, name: 'Nel tuo frigo hai 1 prodotto' })).toBeTruthy()
  await premiEntra(user)
  expect(entra).toHaveBeenCalledWith(CODICE, true)
})

test('con altre persone nel proprio frigo non c\'è scelta e nel dubbio non si elimina: se intanto gli altri escono, i prodotti si salvano', async () => {
  vede({ ...BUONO, solo: false })
  entra.mockResolvedValue('ok')
  const user = apri()
  expect(await screen.findByText('Il frigo in cui sei adesso resta alle altre persone, con i suoi prodotti.')).toBeTruthy()
  expect(screen.queryByRole('radio')).toBeNull()
  await premiEntra(user)
  expect(entra).toHaveBeenCalledWith(CODICE, true)
})

test('solo e senza prodotti: niente scelta, si entra portando', async () => {
  vede({ ...BUONO, prodotti: 0 })
  entra.mockResolvedValue('ok')
  const user = apri()
  await titolo('Entri nel frigo di Anna?')
  expect(screen.queryByRole('radio')).toBeNull()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  await premiEntra(user)
  expect(entra).toHaveBeenCalledWith(CODICE, true)
})

test('annullare porta al frigo senza entrare', async () => {
  vede(BUONO)
  const user = apri()
  await user.click(await screen.findByRole('link', { name: 'Annulla' }))
  expect(screen.getByText('Il frigo')).toBeTruthy()
  expect(entra).not.toHaveBeenCalled()
})

test('si entra una volta sola; mentre le letture si azzerano la pagina non cambia', async () => {
  guarda.mockResolvedValueOnce(BUONO).mockResolvedValue({ esito: 'scaduto' })
  const risposta = inSospeso<Ingresso>()
  entra.mockReturnValue(risposta.promessa)
  const user = apri()
  await premiEntra(user)
  await user.click(screen.getByRole('button', { name: 'Un momento…' }))
  expect(entra).toHaveBeenCalledOnce()
  // Come fa entraNelFrigo quando va bene, prima di rispondere.
  await act(async () => { await letture.resetQueries() })
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Entri nel frigo di Anna?')
  await risposta.risolvi('ok')
  expect(screen.getByText('Il frigo')).toBeTruthy()
  expect(screen.getByText('Sei nel frigo di Anna')).toBeTruthy()
})

test('troppi prodotti: lo si legge e si può non portare niente', async () => {
  vede(BUONO)
  entra.mockResolvedValueOnce('troppi_prodotti').mockResolvedValue('ok')
  const user = apri()
  await premiEntra(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe('Insieme sarebbero troppi: al massimo 1000 prodotti, 300 voci di spesa e 200 categorie. Togli qualcosa dal tuo frigo, oppure scegli "Elimina".') })
  await user.click(screen.getByRole('radio', { name: 'Elimina' }))
  expect(screen.getByRole('alert').textContent).toBe('')
  await premiEntra(user)
  expect(entra).toHaveBeenLastCalledWith(CODICE, false)
  expect(screen.getByText('Il frigo')).toBeTruthy()
})

test('troppe voci ma nessun prodotto: non si consiglia una scelta che non c\'è', async () => {
  vede({ ...BUONO, prodotti: 0 })
  entra.mockResolvedValue('troppi_prodotti')
  const user = apri()
  await premiEntra(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toMatch(/200 categorie\. Togli qualcosa dal tuo frigo\.$/) })
})

test.each([
  ['scaduto', 'Questo invito non vale più'],
  ['pieno', 'Il frigo di Anna è al completo'],
  ['gia_membro', 'Sei già in questo frigo'],
] as const)('entrando si scopre: %s', async (esito, nome) => {
  vede(BUONO)
  entra.mockResolvedValue(esito)
  const user = apri()
  await premiEntra(user)
  expect(await titolo(nome)).toBeTruthy()
})

test('se entrare non riesce si legge l\'errore e si riprova', async () => {
  vede(BUONO)
  entra.mockRejectedValueOnce(new ErroreDati('server')).mockResolvedValue('ok')
  const user = apri()
  await premiEntra(user)
  await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe('Qualcosa non ha funzionato. Riprova tra poco.') })
  await premiEntra(user)
  expect(screen.getByText('Il frigo')).toBeTruthy()
})

test('chi ha annullato prima della risposta non viene spostato, ma sa di essere entrato', async () => {
  vede(BUONO)
  const risposta = inSospeso<Ingresso>()
  entra.mockReturnValue(risposta.promessa)
  const user = apri()
  await premiEntra(user)
  await user.click(screen.getByRole('link', { name: 'altro invito' }))
  await titolo('Entri nel frigo di Anna?')
  await risposta.risolvi('ok')
  expect(screen.queryByText('Il frigo')).toBeNull()
  expect(screen.getByText('Sei nel frigo di Anna')).toBeTruthy()
})

test('con un altro codice si ricomincia da capo', async () => {
  vede(BUONO)
  entra.mockRejectedValue(new ErroreDati('server'))
  const user = apri()
  await user.click(await screen.findByRole('radio', { name: 'Elimina' }))
  await premiEntra(user)
  await user.click(screen.getByRole('link', { name: 'altro invito' }))
  await waitFor(() => { expect(guarda).toHaveBeenCalledWith(ALTRO) })
  expect((await screen.findByRole<HTMLInputElement>('radio', { name: 'Porta con me' })).checked).toBe(true)
  expect(screen.getByRole('alert').textContent).toBe('')
})
