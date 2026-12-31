import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { copia31 } from '@/dati/copia31.ts'
import { ErroreDati } from '@/dati/errori.ts'
import { Importa, PrimaCopia } from './Importa.tsx'

const rete = vi.hoisted((): { stato: string; utente: unknown } => ({ stato: 'dentro', utente: null }))
vi.mock('@/dati/sessione.tsx', () => ({ useSessione: () => rete }))
vi.mock('@/dati/supabase.ts', () => ({ supabase: {} }))
vi.mock('@/dati/copia31.ts', async (originale) => ({ ...(await originale<object>()), copia31: vi.fn() }))
const copia = vi.mocked(copia31)

const prodotto = (n: number) => ({ id: `p${n}`, code: '', name: `Latte ${n}`, food: 'latte', place: 'frigo', qty: 1, exp: '2099-01-01', est: false, added: '2026-12-30' })
const TUTTO = { items: [prodotto(1), prodotto(2)], shop: [{ id: 's', name: 'Pane', done: false }], log: [{ id: 'l', name: 'Uova', food: 'uova', type: 'b', date: '2026-12-01' }], sync: null }
const vecchio = (x: object) => { localStorage.setItem('frigo-v1', JSON.stringify(x)) }

beforeEach(() => {
  localStorage.clear()
  onlineManager.setOnline(true)
  Object.assign(rete, { stato: 'dentro', utente: { id: 'a', email: 'anna@prova.test', nome: 'Anna' } })
  copia.mockReset()
  copia.mockResolvedValue({ prodotti: 2, spesa: 1, movimenti: 1 })
})
function apri(dove = '/') {
  render(
    <StrictMode><QueryClientProvider client={new QueryClient()}><ProviderMessaggio><MemoryRouter initialEntries={[dove]}>
      <Link to="/spesa">vai alla spesa</Link><Link to="/">vai al frigo</Link>
      <Routes>
        <Route path="/importa" element={<Importa />} />
        <Route path="/" element={<PrimaCopia><p>Il frigo</p></PrimaCopia>}><Route path="prodotto/:id" element={null} /></Route>
        <Route path="/spesa" element={<p>La spesa</p>} />
        <Route path="/accedi" element={<p>Accesso</p>} />
      </Routes>
    </MemoryRouter></ProviderMessaggio></QueryClientProvider></StrictMode>,
  )
  return userEvent.setup()
}
const titolo = 'Copi i prodotti della 3.1?'
const chiede = () => screen.findByRole('heading', { level: 1, name: titolo })
const premi = async (user: ReturnType<typeof userEvent.setup>, name: string) => { await user.click(await screen.findByRole('button', { name })) }
const detto = () => document.querySelector('[data-messaggio]')?.textContent

test('chi ha dati della 3.1 trova la domanda, con quanti sono; copia e arriva nel frigo', async () => {
  vecchio(TUTTO)
  const prima = localStorage.getItem('frigo-v1'), user = apri()
  await chiede()
  expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['2 prodotti', '1 voce di spesa', '1 prodotto consumato o buttato'])
  expect(screen.getByText(/anna@prova\.test/)).toBeTruthy()
  await premi(user, 'Copia tutto')
  expect(await screen.findByText('Il frigo')).toBeTruthy()
  expect(copia).toHaveBeenCalledTimes(1)
  expect(copia.mock.calls[0]?.[0].articoli.map((a) => a.nome)).toEqual(['Latte 1', 'Latte 2'])
  expect(detto()).toBe('Copiati 2 prodotti e 1 voce di spesa')
  expect(localStorage.getItem('frigo-v1')).toBe(prima)
})
test('la domanda si fa una volta: dopo "Non ora" o dopo la copia non torna, ma la pagina si apre ancora', async () => {
  vecchio(TUTTO)
  const user = apri()
  await premi(user, 'Non ora')
  expect(await screen.findByText('Il frigo')).toBeTruthy()
  expect(copia).not.toHaveBeenCalled()
  await user.click(screen.getByText('vai alla spesa'))
  await user.click(screen.getByText('vai al frigo'))
  expect(screen.getByText('Il frigo')).toBeTruthy()
})
test.each([['senza dati della 3.1', () => {}], ['con la 3.1 vuota', () => { vecchio({ items: [], shop: [], log: [] }) }], ['senza rete', () => { vecchio(TUTTO); onlineManager.setOnline(false) }]])('%s si va dritti nel frigo', (_, prepara) => {
  prepara()
  apri()
  expect(screen.getByText('Il frigo')).toBeTruthy()
})
test('chi apre un prodotto da un link non viene interrotto', () => {
  vecchio(TUTTO)
  apri('/prodotto/1')
  expect(screen.getByText('Il frigo')).toBeTruthy()
})
test('se non riesce lo dice, resta lì e si può riprovare', async () => {
  vecchio(TUTTO)
  copia.mockRejectedValueOnce(new ErroreDati('insieme'))
  const user = apri('/importa')
  await premi(user, 'Copia tutto')
  expect((await screen.findByRole('alert')).textContent).toContain('al massimo 1000 prodotti e 300 voci di spesa')
  await premi(user, 'Copia tutto')
  expect(await screen.findByText('Il frigo')).toBeTruthy()
})
test('due tocchi: una copia sola', async () => {
  vecchio(TUTTO)
  let risolvi: (v: Awaited<ReturnType<typeof copia31>>) => void = () => {}
  copia.mockReturnValue(new Promise((r) => { risolvi = r }))
  const user = apri('/importa')
  await premi(user, 'Copia tutto')
  await premi(user, 'Un momento…')
  expect(copia).toHaveBeenCalledTimes(1)
  await act(async () => { risolvi({ prodotti: 0, spesa: 0, movimenti: 0 }); await Promise.resolve() })
  expect(detto()).toBe('Era già tutto copiato')
})
test('chi intanto è andato altrove non viene spostato', async () => {
  vecchio(TUTTO)
  let risolvi: (v: Awaited<ReturnType<typeof copia31>>) => void = () => {}
  copia.mockReturnValue(new Promise((r) => { risolvi = r }))
  const user = apri('/importa')
  await premi(user, 'Copia tutto')
  await user.click(screen.getByText('vai alla spesa'))
  await act(async () => { risolvi({ prodotti: 2, spesa: 0, movimenti: 0 }); await Promise.resolve() })
  expect(screen.getByText('La spesa')).toBeTruthy()
  expect(detto()).toBe('Copiati 2 prodotti')
})
test('dice quali restano fuori e che gli altri dispositivi non vedranno le novità', async () => {
  vecchio({ ...TUTTO, items: [prodotto(1), { ...prodotto(2), exp: '' }], sync: { key: 'k' } })
  apri('/importa')
  await chiede()
  expect(screen.getByText(/^1 prodotto resta fuori/)).toBeTruthy()
  expect(screen.getByText(/collegato ad altri/)).toBeTruthy()
})
test('senza rete non si copia, e si dice perché', async () => {
  vecchio(TUTTO)
  onlineManager.setOnline(false)
  apri('/importa')
  await chiede()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Copia tutto' }).disabled).toBe(true)
  expect(screen.getByText(/Senza rete non si può copiare/).getAttribute('role')).toBe('status')
})
test('se non c\'è niente lo dice; chi non è entrato va ad Accedi', async () => {
  apri('/importa')
  expect(await screen.findByRole('heading', { level: 1, name: 'Niente da copiare' })).toBeTruthy()
  Object.assign(rete, { stato: 'fuori', utente: null })
  apri('/importa')
  expect(await screen.findByText('Accesso')).toBeTruthy()
})
