import { onlineManager } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ErroreDati } from '@/dati/errori.ts'
import { BarraAzioni, BottoneSolo } from './BarraAzioni.tsx'
import { Bottone } from './Bottone.tsx'
import { NonAggiornato } from './Lettura.tsx'

const MOTIVO = 'Senza rete puoi solo guardare.'
const rete = (si: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }) }
// L'evento lo sente solo chi è già montato: tra una prova e l'altra non c'è nessuno.
beforeEach(() => { rete(true); onlineManager.setOnline(true) })
afterEach(() => { vi.useRealTimers() })
const bottone = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

test('un pulsante che scrive sul server si spegne senza rete e si riaccende da solo', async () => {
  const errori = vi.spyOn(console, 'error'), tocca = vi.fn()
  const { container } = render(<><Bottone tipo="conferma" rete onClick={tocca}>Salva</Bottone><Bottone tipo="neutro">Chiudi</Bottone><Bottone tipo="modifica" rete disabled>Fermo</Bottone></>)
  const prima = container.innerHTML
  expect(['Salva', 'Chiudi', 'Fermo'].map((n) => bottone(n).disabled)).toEqual([false, false, true])
  rete(false)
  expect(['Salva', 'Chiudi', 'Fermo'].map((n) => bottone(n).disabled)).toEqual([true, false, true])
  await userEvent.click(bottone('Salva'))
  expect(tocca).not.toHaveBeenCalled()
  rete(true)
  expect(container.innerHTML).toBe(prima)
  expect(bottone('Salva').hasAttribute('rete')).toBe(false)
  expect(errori).not.toHaveBeenCalled()
})
test('un collegamento porta altrove, non scrive: resta com\'è', () => {
  render(<BarraAzioni><Bottone tipo="conferma" rete asChild><a href="#/aggiungi">Aggiungi</a></Bottone></BarraAzioni>)
  rete(false)
  const a = screen.getByRole('link', { name: 'Aggiungi' })
  expect(['rete', 'disabled', 'aria-describedby'].filter((x) => a.hasAttribute(x))).toEqual([])
  expect(screen.queryByText(MOTIVO)).toBeNull()
})
test('la barra dice il motivo una volta sola, collegato ai pulsanti spenti, e i posti non cambiano', () => {
  const { container } = render(
    <BarraAzioni>
      <Bottone tipo="conferma" rete>Consumato</Bottone><Bottone tipo="modifica" rete>Modifica</Bottone><Bottone tipo="elimina" rete>Buttato</Bottone><Bottone tipo="neutro">Chiudi</Bottone>
    </BarraAzioni>,
  )
  const posti = () => Array.from(container.querySelectorAll('[data-lato]'), (l) => [l.getAttribute('data-lato'), l.className, l.textContent])
  const prima = posti(), riga = container.querySelector('[aria-live=polite]')
  // La riga c'è già, vuota: chi ascolta lo schermo sente il testo che ci entra.
  expect(riga?.textContent).toBe('')
  rete(false)
  const motivo = screen.getByText(MOTIVO)
  expect(motivo).toBe(riga)
  expect(container.querySelector('[data-barra]')?.firstElementChild).toBe(motivo)
  expect(posti()).toEqual(prima)
  expect(['Consumato', 'Modifica', 'Buttato'].map((n) => bottone(n).getAttribute('aria-describedby'))).toEqual([motivo.id, motivo.id, motivo.id])
  expect(bottone('Chiudi').hasAttribute('aria-describedby')).toBe(false)
  rete(true)
  expect(riga?.textContent).toBe('')
  expect(bottone('Consumato').hasAttribute('aria-describedby')).toBe(false)
})
test('con "Annulla" si sta scrivendo o rispondendo: la barra dice di aspettare, non di guardare', () => {
  render(<BarraAzioni><Bottone tipo="annulla">Annulla</Bottone><Bottone tipo="conferma" rete>Salva</Bottone></BarraAzioni>)
  rete(false)
  expect(document.getElementById(bottone('Salva').getAttribute('aria-describedby') ?? '')?.textContent).toBe('Manca la rete: aspetta che torni.')
  expect(screen.queryByText(MOTIVO)).toBeNull()
})
test('se la schermata lo dice già in alto la barra non lo ripete, ma i pulsanti ci si collegano', () => {
  const { container } = render(<><p id="alto">In alto</p><BarraAzioni detto="alto"><Bottone tipo="neutro">Esci</Bottone><Bottone tipo="conferma" rete>Invita</Bottone></BarraAzioni></>)
  expect(bottone('Invita').hasAttribute('aria-describedby')).toBe(false)
  rete(false)
  expect(container.querySelector('[data-barra]')?.textContent).toBe('EsciInvita')
  expect([bottone('Invita').getAttribute('aria-describedby'), bottone('Esci').getAttribute('aria-describedby')]).toEqual(['alto', null])
})
test('se nella barra non si spegne niente non c\'è niente da spiegare', () => {
  const { container } = render(<BarraAzioni><Bottone tipo="conferma">Riprova</Bottone></BarraAzioni>)
  rete(false)
  expect(container.querySelector('[data-barra]')?.textContent).toBe('Riprova')
  expect(container.querySelector('[aria-live]')).toBeNull()
})
test('con "Salva" spento nemmeno Invio manda il modulo', async () => {
  const invia = vi.fn((e: { preventDefault(): void }) => { e.preventDefault() })
  render(<form onSubmit={invia}><input aria-label="Nome" /><BarraAzioni><Bottone tipo="conferma" type="submit" rete>Salva</Bottone></BarraAzioni></form>)
  rete(false)
  await userEvent.type(screen.getByLabelText('Nome'), 'Pane{Enter}')
  expect(invia).not.toHaveBeenCalled()
  rete(true)
  await userEvent.type(screen.getByLabelText('Nome'), '{Enter}')
  expect(invia).toHaveBeenCalledOnce()
})
test('fuori dalla barra il motivo sta accanto al pulsante', () => {
  render(<BottoneSolo tipo="neutro">Esci dal frigo</BottoneSolo>)
  expect(screen.queryByText(MOTIVO)).toBeNull()
  rete(false)
  expect(bottone('Esci dal frigo').disabled).toBe(true)
  expect(bottone('Esci dal frigo').getAttribute('aria-describedby')).toBe(screen.getByText(MOTIVO).id)
})

const ALLE = new Date('2026-12-31T18:20:00').getTime()
const riga = (stato: 'pronto' | 'vecchio', errore: Error | null = null, aggiornatoIl = ALLE) => <NonAggiornato dati={{ stato, errore, aggiornatoIl, riprova: () => undefined }} />
const detto = () => screen.getByRole('status').textContent
const alle = (ora: string) => { vi.useFakeTimers({ now: new Date(ora) }) }
test('dati vecchi: senza rete, rete che non risponde, altro errore', () => {
  alle('2026-12-31T19:00:00')
  const RETE = new ErroreDati('rete')
  const { rerender } = render(riga('vecchio', RETE))
  expect(detto()).toBe('Aggiornato alle 18:20. Non riesco a collegarmi.')
  rerender(riga('vecchio', new ErroreDati('server')))
  expect(detto()).toBe('Aggiornato alle 18:20. Non riesco ad aggiornare.')
  rete(false)
  expect(detto()).toBe('Senza rete puoi solo guardare. Aggiornato alle 18:20.')
  rerender(riga('vecchio', RETE))
  expect(detto()).toBe('Senza rete puoi solo guardare. Aggiornato alle 18:20.')
  rete(true)
  rerender(riga('pronto'))
  expect(detto()).toBe('')
  expect(screen.getByRole('status').childNodes).toHaveLength(0)
})
test('se non sono di oggi dice il giorno', () => {
  alle('2027-01-01T09:00:00')
  const { rerender } = render(riga('vecchio'))
  rete(false)
  expect(detto()).toBe('Senza rete puoi solo guardare. Aggiornato ieri alle 18:20.')
  rerender(riga('vecchio', null, new Date('2026-12-28T18:20:00').getTime()))
  expect(detto()).toBe('Senza rete puoi solo guardare. Aggiornato il 28 dicembre 2026 alle 18:20.')
})
test('mentre arrivano quelli nuovi: niente per due secondi, poi lo dice; ogni attesa riparte da capo', () => {
  alle('2026-12-31T19:00:00')
  const passa = (ms: number) => { act(() => { vi.advanceTimersByTime(ms) }) }
  const { rerender } = render(riga('vecchio'))
  passa(1_900)
  expect(detto()).toBe('')
  passa(200)
  expect(detto()).toBe('Aggiornato alle 18:20. Cerco le novità.')
  rerender(riga('pronto'))
  expect(detto()).toBe('')
  rerender(riga('vecchio'))
  passa(1_900)
  expect(detto()).toBe('')
  passa(200)
  expect(detto()).toBe('Aggiornato alle 18:20. Cerco le novità.')
})
