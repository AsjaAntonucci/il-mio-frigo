import { onlineManager } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { Categorie } from './Categorie.tsx'

const MIA = { chiave: 'miaabcdefghijkl', nome: 'Tisane', icona: 'te', posto: 'dispensa', giorni: 300 }
const mie = vi.hoisted(() => ({ tutte: [] as unknown[], stato: 'pronto' }))
vi.mock('@/dati/categorie.tsx', () => ({ creaCategoria: vi.fn(), eliminaCategoria: vi.fn(), rinominaCategoria: vi.fn(), useCategorieMie: () => ({ mie: mie.tutte, stato: mie.stato, errore: null, aggiornatoIl: Date.now(), riprova: () => undefined }) }))
vi.mock('@/dati/articoli.ts', () => ({ useArticoli: () => ({ articoli: [], stato: 'pronto', errore: null }) }))
const rete = (si: boolean) => { mie.stato = si ? 'pronto' : 'vecchio'; act(() => { onlineManager.setOnline(si) }) }
beforeEach(() => { rete(true); mie.tutte = [MIA]; vi.stubGlobal('matchMedia', () => ({ matches: false })) })
const apri = () => { render(<ProviderMessaggio><MemoryRouter><Categorie /></MemoryRouter></ProviderMessaggio>); return userEvent.setup() }
const spenti = (dove: ParentNode = document) => Array.from(dove.querySelectorAll('button')).filter((b) => b.disabled).map((b) => b.textContent)
const finestra = () => screen.getByRole('dialog')
const MOTIVO = 'Manca la rete: aspetta che torni.'

test.each([['con categorie', [MIA]], ['senza', []]])('%s: "Nuova categoria" si spegne e il perché è in alto, una volta sola', (_caso, tutte) => {
  mie.tutte = tutte
  apri()
  expect(spenti()).toEqual([])
  rete(false)
  expect(spenti()).toEqual(['Nuova categoria'])
  const motivo = screen.getByText(/^Senza rete puoi solo guardare\. Aggiornato alle \d\d:\d\d\.$/)
  expect(screen.getAllByText(/rete/)).toEqual([motivo])
  expect(screen.getByRole('button', { name: 'Nuova categoria' }).getAttribute('aria-describedby')).toBe(motivo.id)
})
test('una categoria si apre anche senza rete, ma non si rinomina né si elimina', async () => {
  const user = apri()
  rete(false)
  await user.click(screen.getByRole('button', { name: /^Tisane/ }))
  expect(spenti(finestra())).toEqual(['Elimina', 'Salva'])
  expect(finestra().textContent).toContain(MOTIVO)
  rete(true)
  await user.click(screen.getByRole('button', { name: 'Elimina' }))
  rete(false)
  expect(spenti(finestra())).toEqual(['Elimina', 'Salva', 'Elimina'])
})
test('la rete cade creando una categoria: ciò che è scritto resta', async () => {
  const user = apri()
  await user.click(screen.getByRole('button', { name: 'Nuova categoria' }))
  await user.type(screen.getByLabelText('Nome'), 'Infusi')
  rete(false)
  expect(spenti(finestra())).toEqual(['Crea categoria'])
  expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Infusi')
})
test('senza categorie: invita a crearne una solo se si può', () => {
  mie.tutte = []
  apri()
  expect(screen.getByText(/creala qui\.$/)).toBeTruthy()
  rete(false)
  expect(screen.getByText(/^Le \d+ dell'app ci sono sempre\.$/)).toBeTruthy()
})
test('mentre arriva la lettura nuova si vedono quelle salvate, e quante sono', () => {
  mie.stato = 'vecchio'
  apri()
  expect(screen.getByRole('button', { name: /^Tisane/ })).toBeTruthy()
  expect(screen.getByText('1 categoria')).toBeTruthy()
  expect(spenti()).toEqual([])
})
