import type { ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Articolo } from '@/dominio/articolo.ts'
import { Cartellino } from './Cartellino.tsx'
import { Quantita } from './Quantita.tsx'
import { RigaProdotto } from './RigaProdotto.tsx'
import { Ripiano } from './Ripiano.tsx'
import { Vetrina } from './Vetrina.tsx'

const OGGI = '2026-12-30'
let n = 0
const prodotto = (dati: Partial<Articolo>): Articolo => ({
  id: `p${++n}`, codice: null, nome: 'Latte', marca: '', descrizione: '', categoria: 'latte', icona: null, formato: '',
  quantita: 1, posto: 'frigo', scadenza: OGGI, stimata: false, versione: 1, creato_da: null, creato_il: '2026-12-01T00:00:00Z', modificato_da: null, ...dati,
})
const pulsanti = () => screen.getAllByRole('button').map((b) => b.textContent)

test('ogni ripiano prende solo i suoi prodotti, per scadenza e poi per nome', () => {
  const articoli = [
    prodotto({ nome: 'Uova', scadenza: '2027-01-02' }), prodotto({ nome: 'Zucchine', scadenza: '2026-12-31' }), prodotto({ nome: 'Riso', scadenza: '2027-01-03' }),
    prodotto({ nome: 'Èclair', scadenza: '2026-12-31' }), prodotto({ nome: 'Mozzarella', scadenza: '2026-12-28' }), prodotto({ nome: 'Pollo', scadenza: OGGI }),
  ]
  const { unmount } = render(<Ripiano stato="presto" articoli={articoli} oggi={OGGI} onApri={vi.fn()} />)
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Scade presto')
  expect(pulsanti()).toEqual(['OggiPollo', 'DomaniÈclair', 'DomaniZucchine', 'Tra 3 giorniUova'])
  unmount()
  const scaduti = render(<Ripiano stato="scaduto" articoli={articoli} oggi={OGGI} onApri={vi.fn()} />)
  expect(pulsanti()).toEqual(['Scaduto Da 2 giorniMozzarella'])
  scaduti.unmount()
  render(<Ripiano stato="bene" articoli={articoli} oggi={OGGI} onApri={vi.fn()} />)
  expect(pulsanti()).toEqual(['Tra 4 giorniRiso'])
})
test('un ripiano vuoto non si vede, tranne "Scade presto" che lo dice', () => {
  const { container } = render(<><Ripiano stato="scaduto" articoli={[]} oggi={OGGI} onApri={vi.fn()} /><Ripiano stato="bene" articoli={[]} oggi={OGGI} onApri={vi.fn()} /></>)
  expect(container.innerHTML).toBe('')
  render(<Ripiano stato="presto" articoli={[]} oggi={OGGI} onApri={vi.fn()} />)
  expect(screen.getByText('Niente nei prossimi 3 giorni')).toBeTruthy()
})
test('marca e pezzi sotto il nome, un tocco apre il prodotto giusto', async () => {
  const apri = vi.fn(), p = prodotto({ nome: '<img src=x onerror=alert(1)>', marca: 'Granarolo', quantita: 2 })
  const { container } = render(<Ripiano stato="presto" articoli={[prodotto({}), p]} oggi={OGGI} onApri={apri} />)
  expect(pulsanti()[0]).toContain('Granarolo, 2 pezzi')
  expect(container.querySelector('img')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: /onerror/ }))
  expect(apri.mock.calls).toEqual([[p]])
})

test('una data stimata resta segnata come tale', () => {
  render(<Ripiano stato="presto" articoli={[prodotto({ nome: 'Uova', stimata: true }), prodotto({ nome: 'Zucca' })]} oggi={OGGI} onApri={vi.fn()} />)
  expect(pulsanti()).toEqual(['OggiUova Data stimata', 'OggiZucca'])
})

test('riga da aprire: icona, nome, marca e scadenza', async () => {
  const apri = vi.fn(), p = prodotto({ marca: 'Granarolo', scadenza: '2026-12-29' })
  render(<ul><RigaProdotto articolo={p} oggi={OGGI} onApri={apri} /></ul>)
  await userEvent.click(screen.getByRole('button', { name: 'Latte Granarolo Scaduto da 1 giorno' }))
  expect(apri).toHaveBeenCalledWith(p)
})
test('riga da spuntare: una casella con il nome del prodotto; se non si può, dice perché', async () => {
  const cambia = vi.fn(), si = prodotto({ nome: 'Uova' }), no = prodotto({ nome: 'Mozzarella', scadenza: '2026-12-28' })
  render(<ul>
    <RigaProdotto articolo={si} oggi={OGGI} selezione={{ scelto: false, onCambia: cambia }} />
    <RigaProdotto articolo={no} oggi={OGGI} selezione={{ scelto: false, onCambia: cambia, impedita: 'Non si può usare' }} />
  </ul>)
  await userEvent.click(screen.getByRole('checkbox', { name: 'Uova Oggi' }))
  expect(cambia.mock.calls).toEqual([[true]])
  const casella = screen.getByRole('checkbox', { name: 'Mozzarella Non si può usare Scaduto da 2 giorni' })
  expect((casella as HTMLInputElement).disabled).toBe(true)
})

test('cartellino: breve sul ripiano, con la data intera nel dettaglio, tratteggiato senza data', () => {
  const testo = (e: ReactElement) => { const { container, unmount } = render(e); const t = container.textContent; unmount(); return t }
  expect(testo(<Cartellino scadenza="2028-03-03" oggi={OGGI} />)).toBe('mar 2028')
  expect(testo(<Cartellino scadenza="2028-03-03" oggi={OGGI} esteso />)).toBe('3 mar 2028')
  expect(testo(<Cartellino scadenza="2026-12-28" oggi={OGGI} />)).toBe('Scaduto Da 2 giorni')
  expect(testo(<Cartellino scadenza={null} oggi={OGGI} />)).toBe('Scadenza?')
})
test('vetrina: nome, marca e formato sopra, cartellino sotto; il ripiano prende il colore della scadenza', () => {
  const { container, rerender } = render(<Vetrina nome="Latte intero" marca="Granarolo" formato="1 l" categoria="latte" scadenza={null} oggi={OGGI} />)
  const vetrina = () => container.querySelector<HTMLElement>('.vetrina')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Latte intero')
  expect(screen.getByText('Granarolo, 1 l')).toBeTruthy()
  expect(vetrina()?.dataset['stato']).toBe('bene')
  rerender(<Vetrina nome="" marca="" formato="" categoria="latte" scadenza="2026-12-31" oggi={OGGI} />)
  expect(vetrina()?.dataset['stato']).toBe('presto')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Nuovo prodotto')
  expect(screen.getByText('Domani')).toBeTruthy()
})
test('quantità: si ferma ai limiti e i pulsanti dicono che cosa fanno', async () => {
  const cambia = vi.fn()
  const { rerender } = render(<Quantita etichetta="Quantità" valore={1} min={1} max={3} onCambia={cambia} />)
  expect(screen.getByRole('group', { name: 'Quantità' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Uno in meno' }))
  expect(cambia).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Uno in più' }))
  expect(cambia.mock.calls).toEqual([[2]])
  rerender(<Quantita etichetta="Quantità" valore={3} min={1} max={3} onCambia={cambia} />)
  // Il pulsante premuto tiene il fuoco anche quando arriva al limite.
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Uno in più' }))
  await userEvent.click(screen.getByRole('button', { name: 'Uno in più' }))
  expect(cambia).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status').textContent).toBe('3')
})
