import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { Guscio } from './Guscio.tsx'
import { Scelta } from './Filtri.tsx'
import { Intestazione } from './Intestazione.tsx'

const scorri = vi.fn()
beforeEach(() => { scorri.mockClear(); vi.stubGlobal('scrollTo', scorri) })
const apri = (percorso: string) => render(<MemoryRouter initialEntries={[percorso]}><Guscio><Intestazione titolo="Prova" /></Guscio></MemoryRouter>)
const voci = () => within(screen.getByRole('navigation', { name: 'Sezioni' })).getAllByRole('link')

test('sezioni sempre nello stesso ordine', () => {
  apri('/spesa')
  expect(voci().map((v) => v.textContent)).toEqual(['Frigo', 'Ricette', 'Aggiungi', 'Spesa', 'Profilo'])
})
test.each([
  ['/', 'Frigo'], ['/prodotto/12/modifica', 'Frigo'], ['/ricette', 'Ricette'], ['/ricette/crea', 'Ricette'],
  ['/aggiungi', 'Aggiungi'], ['/aggiungi/scheda', 'Aggiungi'], ['/spesa', 'Spesa'], ['/profilo', 'Profilo'],
])('%s accende solo %s', (percorso, attesa) => {
  apri(percorso)
  expect(voci().filter((v) => v.getAttribute('aria-current') === 'page').map((v) => v.textContent)).toEqual([attesa])
})
test.each(['/ricettario', '/accedi'])('%s non accende nessuna sezione', (percorso) => {
  apri(percorso)
  expect(voci().some((v) => v.hasAttribute('aria-current'))).toBe(false)
})
test("cambiando sezione si riparte dall'alto e il fuoco va al contenuto; all'apertura no", async () => {
  apri('/')
  expect(document.activeElement).toBe(document.body)
  await userEvent.click(screen.getByRole('link', { name: 'Spesa' }))
  expect(document.activeElement).toBe(screen.getByRole('main'))
  expect(scorri.mock.calls).toEqual([[0, 0]])
})
test('un prodotto si apre sopra il frigo: chi sta sotto non si muove e il fuoco non cambia', async () => {
  render(<MemoryRouter initialEntries={['/?cerca=lat']}><Guscio><Link to="/prodotto/12?cerca=lat">Latte</Link><Link to="/?cerca=lat">Chiudi</Link></Guscio></MemoryRouter>)
  await userEvent.click(screen.getByRole('link', { name: 'Latte' }))
  await userEvent.click(screen.getByRole('link', { name: 'Chiudi' }))
  expect(scorri).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Chiudi' }))
})
test('il titolo della scheda segue la schermata', () => {
  const { rerender } = render(<Intestazione titolo="Frigo" stato="13 prodotti" />)
  expect(document.title).toBe('Frigo | Il mio frigo')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Frigo')
  expect(screen.getByText('13 prodotti')).toBeTruthy()
  act(() => { rerender(<Intestazione titolo="Spesa" />) })
  expect(document.title).toBe('Spesa | Il mio frigo')
})
test('nella fascia: ritorno, titolo, stato e controlli, in quest\'ordine', () => {
  render(<MemoryRouter><Intestazione titolo="Carbonara" stato="Ti manca il pecorino" indietro={{ a: '/ricette', testo: 'Torna alle ricette' }}><p>Controlli</p></Intestazione></MemoryRouter>)
  expect(screen.getByRole('banner').textContent).toBe('Torna alle ricetteCarbonaraTi manca il pecorinoControlli')
  expect(screen.getByRole('link', { name: 'Torna alle ricette' }).getAttribute('href')).toBe('/ricette')
})
test('il segno del menu sta sulla sezione aperta e sparisce dove non ce n\'è una', () => {
  const segno = (percorso: string) => {
    const { container, unmount } = apri(percorso)
    const e = container.querySelector<HTMLElement>('nav [data-segno]')
    const r = [e?.style.getPropertyValue('--i'), e?.dataset['segno']]
    unmount()
    return r
  }
  expect(segno('/ricette/crea')).toEqual(['1', 'si'])
  expect(segno('/aggiungi')).toEqual(['2', 'aggiungi'])
  expect(segno('/ricettario')).toEqual(['0', 'no'])
})
test('nella scelta il segno segue la voce scelta', async () => {
  const cambia = vi.fn(), voci = [{ valore: 'a', nome: 'Frigo' }, { valore: 'b', nome: 'Freezer' }] as const
  const { container, rerender } = render(<Scelta legenda="Dove" voci={voci} scelta="a" onCambia={cambia} />)
  const i = () => container.querySelector<HTMLElement>('.scelta')?.style.getPropertyValue('--i')
  expect(i()).toBe('0')
  await userEvent.click(screen.getByRole('radio', { name: 'Freezer' }))
  expect(cambia).toHaveBeenCalledWith('b')
  rerender(<Scelta legenda="Dove" voci={voci} scelta="b" onCambia={cambia} />)
  expect(i()).toBe('1')
})
