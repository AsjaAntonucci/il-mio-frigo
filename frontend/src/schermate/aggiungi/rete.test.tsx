import { onlineManager } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { salvaArticolo } from '@/dati/articoli.ts'
import { ErroreDati } from '@/dati/errori.ts'
import type { Articolo } from '@/dominio/articolo.ts'
import { Aggiungi } from './Aggiungi.tsx'

const CODICE = '8076800195057'
const finto = vi.hoisted(() => ({ articoli: [] as unknown[] }))
vi.mock('@/dati/articoli.ts', () => ({ nomeDi: vi.fn(), salvaArticolo: vi.fn(), useArticoli: () => ({ articoli: finto.articoli, stato: 'pronto', errore: null, aggiornatoIl: 1, riprova: () => undefined }) }))
vi.mock('@/dati/sessione.tsx', () => ({ useSessione: () => ({ stato: 'dentro', utente: { id: 'anna', email: '', nome: 'Anna' } }) }))
vi.mock('@/dati/cerca.ts', () => ({ cercaProdotto: () => Promise.resolve({ esito: 'trovato', prodotto: { nome: 'Spaghetti', marca: 'Barilla', categoria: 'pasta', formato: '500 g', posto: 'dispensa', fonte: '' } }) }))
vi.mock('@/lib/lettura.ts', () => ({ prepara: () => Promise.resolve(), leggi: () => Promise.resolve(null) }))
const salva = vi.mocked(salvaArticolo)

const rete = (si: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }) }
/** Le tracce ancora accese: la spia della fotocamera. */
let accese = 0
const chiedi = vi.fn()
beforeEach(() => {
  rete(true)
  onlineManager.setOnline(true)
  sessionStorage.clear()
  finto.articoli = []
  salva.mockReset().mockResolvedValue({ esito: 'ok' })
  accese = 0
  chiedi.mockReset().mockImplementation(() => {
    let viva = true
    accese++
    const traccia = { stop: () => { if (viva) { viva = false; accese-- } }, addEventListener: () => undefined }
    return Promise.resolve({ getTracks: () => [traccia], getVideoTracks: () => [traccia] })
  })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: chiedi } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  Element.prototype.scrollIntoView = () => undefined
})
afterEach(() => { Reflect.deleteProperty(navigator, 'mediaDevices') })
function apri(dove = '/aggiungi') {
  render(<StrictMode><ProviderMessaggio><MemoryRouter initialEntries={[dove]}><Routes>
    <Route path="/" element={<h1>Frigo</h1>} />
    <Route path="/aggiungi/:passo?/:codice?" element={<Aggiungi />} />
  </Routes></MemoryRouter></ProviderMessaggio></StrictMode>)
  return userEvent.setup()
}
const bottone = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const campo = (nome: string) => screen.getByLabelText<HTMLInputElement>(nome)
const MOTIVO = 'Manca la rete: aspetta che torni.'

test('senza rete la fotocamera si spegne davvero e lo si dice; quando torna si riaccende da sola', async () => {
  apri()
  expect(await screen.findByText('Inquadra il codice a barre')).toBeTruthy()
  expect(accese).toBe(1)
  rete(false)
  expect(screen.getByRole('heading', { name: 'Senza rete non puoi aggiungere' })).toBeTruthy()
  expect(screen.getByText('Appena torna la rete si accende la fotocamera.')).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1, name: 'Aggiungi' })).toBeTruthy()
  expect(document.querySelector('video')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Scrivi a mano' })).toBeNull()
  expect(accese).toBe(0)
  rete(true)
  expect(await screen.findByText('Inquadra il codice a barre')).toBeTruthy()
  expect(accese).toBe(1)
})
test('aperta senza rete non chiede nemmeno il permesso', async () => {
  onlineManager.setOnline(false)
  apri()
  await act(() => Promise.resolve())
  expect(screen.getByRole('heading', { name: 'Senza rete non puoi aggiungere' })).toBeTruthy()
  expect(chiedi).not.toHaveBeenCalled()
})
test('le cifre già scritte si ritrovano', async () => {
  chiedi.mockRejectedValue(new DOMException('no', 'NotFoundError'))
  const user = apri()
  await user.type(await screen.findByLabelText('Numero sotto le barre'), '80768')
  rete(false)
  expect(screen.queryByLabelText('Numero sotto le barre')).toBeNull()
  rete(true)
  expect((await screen.findByLabelText<HTMLInputElement>('Numero sotto le barre')).value).toBe('80768')
})
test('la scheda aperta non si chiude, si continua a compilare e si salva quando torna la rete', async () => {
  const user = apri('/aggiungi/mano')
  await user.type(campo('Nome'), 'Bur')
  rete(false)
  await user.type(campo('Nome'), 'ro')
  await user.type(campo('Scadenza'), '050127')
  expect(bottone('Salva prodotto').disabled).toBe(true)
  expect(bottone('Annulla').disabled).toBe(false)
  expect(screen.getByRole('dialog').textContent).toContain(MOTIVO)
  await user.type(campo('Nome'), '{Enter}')
  expect(salva).not.toHaveBeenCalled()
  expect(document.querySelector('video')).toBeNull()
  rete(true)
  expect([campo('Nome').value, campo('Scadenza').value]).toEqual(['Burro', '05/01/27'])
  await user.click(bottone('Salva prodotto'))
  expect(await screen.findByText('Burro: nel frigo')).toBeTruthy()
  expect(salva).toHaveBeenCalledOnce()
})
test('anche quella aperta da un codice', async () => {
  const user = apri(`/aggiungi/codice/${CODICE}`)
  await user.type(await screen.findByLabelText('Scadenza'), '050127')
  rete(false)
  expect(bottone('Salva prodotto').disabled).toBe(true)
  expect(campo('Scadenza').value).toBe('05/01/27')
})
test('la rete cade mentre si salva: si può uscire subito, e se si aspetta la scheda torna com\'era', async () => {
  let rifiuta: (e: unknown) => void = () => undefined
  salva.mockReturnValueOnce(new Promise((_, no) => { rifiuta = no }))
  const user = apri('/aggiungi/mano')
  await user.type(campo('Nome'), 'Burro')
  await user.type(campo('Scadenza'), '050127')
  await user.click(bottone('Salva prodotto'))
  expect(bottone('Annulla').disabled).toBe(true)
  rete(false)
  expect(bottone('Annulla').disabled).toBe(false)
  await act(async () => { rifiuta(new ErroreDati('rete')); await Promise.resolve() })
  expect(campo('Nome').matches(':disabled')).toBe(false)
  expect(campo('Nome').value).toBe('Burro')
  rete(true)
  await user.click(bottone('Salva prodotto'))
  expect(await screen.findByText('Burro: nel frigo')).toBeTruthy()
  expect(salva.mock.calls[0]?.[0].id).toBe(salva.mock.calls[1]?.[0].id)
})
test('"Annulla" mentre un salvataggio senza rete è ancora in viaggio chiude davvero', async () => {
  salva.mockReturnValueOnce(new Promise(() => undefined))
  const user = apri('/aggiungi/mano')
  await user.type(campo('Nome'), 'Burro')
  await user.type(campo('Scadenza'), '050127')
  await user.click(bottone('Salva prodotto'))
  rete(false)
  await user.click(bottone('Annulla'))
  await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
})
test('"Ne hai già": si spengono le due scelte che scrivono', async () => {
  const gemello: Articolo = { id: 'x', codice: CODICE, nome: 'Spaghetti', marca: '', descrizione: '', categoria: 'pasta', icona: null, formato: '', quantita: 1, posto: 'dispensa', scadenza: '2027-01-05', stimata: false, versione: 1, creato_da: null, creato_il: '', modificato_da: null }
  finto.articoli = [gemello]
  const user = apri(`/aggiungi/codice/${CODICE}`)
  await user.type(await screen.findByLabelText('Scadenza'), '050127')
  await user.click(bottone('Salva prodotto'))
  await screen.findByRole('heading', { name: 'Ne hai già 1 con questa scadenza' })
  rete(false)
  expect(['Indietro', 'Aggiungi a parte', 'Porta a 2'].map((n) => bottone(n).disabled)).toEqual([false, true, true])
})
test('dopo "Porta a 2" lo stesso codice si riapre con la scadenza vuota', async () => {
  const gemello: Articolo = { id: 'x', codice: CODICE, nome: 'Spaghetti', marca: '', descrizione: '', categoria: 'pasta', icona: null, formato: '', quantita: 1, posto: 'dispensa', scadenza: '2027-01-05', stimata: false, versione: 1, creato_da: null, creato_il: '', modificato_da: null }
  finto.articoli = [gemello]
  const user = apri(`/aggiungi/codice/${CODICE}`)
  await user.type(await screen.findByLabelText('Scadenza'), '050127')
  await user.click(bottone('Salva prodotto'))
  await user.click(await screen.findByRole('button', { name: 'Porta a 2' }))
  expect(await screen.findByText('Spaghetti: in dispensa')).toBeTruthy()
  expect(sessionStorage).toHaveLength(0)
})
