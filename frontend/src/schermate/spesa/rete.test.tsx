import { onlineManager } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { ErroreDati } from '@/dati/errori.ts'
import { aggiungiAllaSpesa, segnaComprata, togliComprate } from '@/dati/spesa.ts'
import { Spesa } from './Spesa.tsx'

const VOCI = [{ id: '1', nome: 'Pane', categoria: 'pane', comprata: false }, { id: '2', nome: 'Mele', categoria: 'mele', comprata: true }]
const lista = vi.hoisted(() => ({ voci: [] as unknown[] }))
vi.mock('@/dati/spesa.ts', () => ({
  aggiungiAllaSpesa: vi.fn(), segnaComprata: vi.fn(), togliComprate: vi.fn(), rimetti: vi.fn(),
  useSpesa: () => ({ voci: lista.voci, stato: 'vecchio', errore: null, aggiornatoIl: Date.now(), riprova: () => undefined }),
}))
const rete = (si: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }) }
beforeEach(() => { vi.mocked(aggiungiAllaSpesa).mockReset(); rete(true); onlineManager.setOnline(true); lista.voci = VOCI; vi.stubGlobal('matchMedia', () => ({ matches: false })) })
const apri = () => { render(<ProviderMessaggio><Spesa /></ProviderMessaggio>); return userEvent.setup() }
const comandi = () => [...screen.getAllByRole('checkbox'), screen.getByRole('button', { name: 'Aggiungi' }), screen.getByRole('button', { name: 'Togli le prese' })]

test('senza rete la lista si legge e non si cambia; tornata la rete tutto si riaccende', async () => {
  const user = apri()
  expect(comandi().map((c) => c.matches(':disabled'))).toEqual([false, false, false, false])
  rete(false)
  expect(comandi().map((c) => c.matches(':disabled'))).toEqual([true, true, true, true])
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Mele' }).checked).toBe(true)
  for (const c of comandi()) await user.click(c)
  expect([segnaComprata, togliComprate, aggiungiAllaSpesa].map((f) => vi.mocked(f).mock.calls.length)).toEqual([0, 0, 0])
  expect(screen.getByText(/^Senza rete puoi solo guardare\. Aggiornato alle \d\d:\d\d\.$/)).toBeTruthy()
  rete(true)
  expect(comandi().map((c) => c.matches(':disabled'))).toEqual([false, false, false, false])
})
test('la rete cade mentre si scrive: testo e cursore restano, Invio non fa niente, e quando torna si continua', async () => {
  const user = apri(), campo = screen.getByRole<HTMLInputElement>('textbox')
  await user.type(campo, 'Fari')
  expect(campo.hasAttribute('aria-describedby')).toBe(false)
  rete(false)
  await user.keyboard('xx{Enter}')
  expect([campo.value, campo.readOnly, document.activeElement === campo]).toEqual(['Fari', true, true])
  for (const e of [campo, screen.getByRole('button', { name: 'Aggiungi' })]) expect(document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/^Senza rete puoi solo guardare\./)
  fireEvent.submit(campo)
  expect(campo.value).toBe('Fari')
  expect(aggiungiAllaSpesa).not.toHaveBeenCalled()
  rete(true)
  await user.keyboard('na{Enter}')
  expect(vi.mocked(aggiungiAllaSpesa).mock.calls[0]?.[0]).toBe('Farina')
})
test('cade appena dopo aver toccato "Aggiungi": ciò che si era scritto torna nel campo', async () => {
  let rifiuta: (e: unknown) => void = () => undefined
  vi.mocked(aggiungiAllaSpesa).mockReturnValueOnce(new Promise((_, no) => { rifiuta = no }))
  const user = apri()
  await user.type(screen.getByRole('textbox'), 'Farina{Enter}')
  rete(false)
  await act(async () => { rifiuta(new ErroreDati('rete')); await Promise.resolve() })
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Farina')
})
test('lista vuota senza rete: non invita a scrivere, e il motivo si dice una volta sola', () => {
  lista.voci = []
  apri()
  expect(screen.getByText('Scrivi qui sopra la prossima cosa da comprare.')).toBeTruthy()
  rete(false)
  expect(screen.queryByText('Scrivi qui sopra la prossima cosa da comprare.')).toBeNull()
  expect(screen.getByRole('heading', { name: 'La lista è vuota' })).toBeTruthy()
  expect(document.body.textContent.match(/rete/g)).toHaveLength(1)
})
