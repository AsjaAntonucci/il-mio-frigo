import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { nomeDi } from '@/dati/articoli.ts'
import { ErroreDati } from '@/dati/errori.ts'
import type { Articolo } from '@/dominio/articolo.ts'
import { Dettaglio } from './Dettaglio.tsx'

const LATTE: Articolo = {
  id: 'l', codice: null, nome: 'Latte', marca: '', descrizione: '', categoria: 'latte', icona: null, formato: '', quantita: 2, posto: 'frigo',
  scadenza: '2027-01-05', stimata: false, versione: 1, creato_da: 'bruno', creato_il: '2026-12-31T10:00:00Z', modificato_da: null,
}
const frigo = vi.hoisted(() => ({ lettura: {} as { articoli: unknown[]; stato: string; errore: Error | null } }))
vi.mock('@/dati/articoli.ts', () => ({ nomeDi: vi.fn(), salvaArticolo: vi.fn(), useArticoli: () => frigo.lettura }))
vi.mock('@/dati/sessione.tsx', () => ({ useSessione: () => ({ stato: 'dentro', utente: { id: 'anna', email: '', nome: 'Anna' } }) }))
const nome = vi.mocked(nomeDi)

const rete = (si: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }) }
let richieste = new QueryClient()
beforeEach(() => {
  rete(true)
  onlineManager.setOnline(true)
  frigo.lettura = { articoli: [LATTE], stato: 'pronto', errore: null }
  nome.mockReset().mockResolvedValue('Bruno')
  richieste = new QueryClient({ defaultOptions: { queries: { networkMode: 'always', refetchOnReconnect: true } } })
})
const albero = (dove = '/prodotto/l') => (
  <QueryClientProvider client={richieste}><ProviderMessaggio><MemoryRouter initialEntries={[dove]}><Routes>
    <Route path="/prodotto/:id/:azione?" element={<Dettaglio />} />
  </Routes></MemoryRouter></ProviderMessaggio></QueryClientProvider>
)
const apri = (dove?: string) => render(albero(dove))
const spenti = () => screen.getAllByRole<HTMLButtonElement>('button').filter((b) => b.disabled).map((b) => b.textContent)

test('senza rete il prodotto si legge ma non si tocca', () => {
  apri()
  expect(spenti()).toEqual([])
  rete(false)
  expect(spenti()).toEqual(['Buttato', 'Modifica', 'Consumato'])
  expect(screen.getByText('Senza rete puoi solo guardare.')).toBeTruthy()
  rete(true)
  expect(spenti()).toEqual([])
})
test('modifica già aperta: resta compilabile, "Salva" si spegne', () => {
  apri('/prodotto/l/modifica')
  rete(false)
  expect(spenti()).toEqual(['Salva'])
  expect(screen.getByText('Manca la rete: aspetta che torni.')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Scadenza').matches(':disabled')).toBe(false)
})
test('un nome che non si è potuto leggere si richiede: quando torna la rete, e riaprendo', async () => {
  nome.mockResolvedValue(null)
  const { unmount } = apri()
  await vi.waitFor(() => { expect(richieste.getQueryState(['nome', 'bruno'])?.status).toBe('success') })
  expect(screen.queryByText('Aggiunto da')).toBeNull()
  rete(false)
  nome.mockResolvedValue('Bruno')
  rete(true)
  expect(await screen.findByText('Bruno')).toBeTruthy()
  unmount()

  richieste.setQueryData(['nome', 'bruno'], null)
  apri()
  expect(await screen.findByText('Bruno')).toBeTruthy()
})
test('un nome già letto non si richiede', async () => {
  const { unmount } = apri()
  expect(await screen.findByText('Bruno')).toBeTruthy()
  unmount()
  apri()
  rete(false)
  rete(true)
  expect(screen.getByText('Bruno')).toBeTruthy()
  expect(nome).toHaveBeenCalledOnce()
})
test.each(['/prodotto/l', '/prodotto/l/modifica'])('%s: non è nella copia ma la lettura nuova sta arrivando: si aspetta, poi si apre', (dove) => {
  frigo.lettura = { articoli: [], stato: 'vecchio', errore: null }
  const { rerender } = apri(dove)
  expect(screen.getByRole('dialog', { name: 'Apro il frigo' })).toBeTruthy()
  expect(within(screen.getByRole('dialog')).getByRole('status').textContent).toBe('Un momento.')
  expect(screen.queryByText('Prodotto non trovato')).toBeNull()
  frigo.lettura = { articoli: [LATTE], stato: 'pronto', errore: null }
  rerender(albero(dove))
  expect(screen.queryByText('Apro il frigo')).toBeNull()
  expect(screen.getByRole('dialog', { name: /Latte$/ }).contains(document.activeElement)).toBe(true)
})
test('non trovato: con la rete forse è stato tolto, senza rete forse non è salvato qui', () => {
  frigo.lettura = { articoli: [], stato: 'pronto', errore: null }
  apri()
  expect(screen.getByText('Forse è stato tolto dal frigo.')).toBeTruthy()
  frigo.lettura = { articoli: [], stato: 'vecchio', errore: new ErroreDati('rete') }
  rete(false)
  expect(screen.getByRole('heading', { name: 'Prodotto non trovato' })).toBeTruthy()
  expect(screen.getByText('Non è tra i prodotti salvati su questo dispositivo.')).toBeTruthy()
  expect(screen.queryByText('Forse è stato tolto dal frigo.')).toBeNull()
})
