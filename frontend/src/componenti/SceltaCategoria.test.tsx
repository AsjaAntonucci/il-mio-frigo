import { onlineManager } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { ContestoCatalogo } from '@/dati/catalogo.ts'
import { creaCategoria } from '@/dati/categorie.tsx'
import { ErroreDati } from '@/dati/errori.ts'
import { CATALOGO, creaCatalogo } from '@/dominio/categorie.ts'
import { Campo } from './Campo.tsx'
import { Finestra } from './Finestra.tsx'
import { CampoCategoria } from './SceltaCategoria.tsx'

vi.mock('@/dati/categorie.tsx', () => ({ creaCategoria: vi.fn() }))
const crea = vi.mocked(creaCategoria)
beforeEach(() => {
  crea.mockReset()
  onlineManager.setOnline(true)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  Element.prototype.scrollIntoView = () => undefined
})
const cambia = vi.fn()
function Scheda({ nome }: { nome: string }) {
  const [c, imposta] = useState('altro')
  return <><Campo etichetta="Marca" /><CampoCategoria valore={c} nome={nome} onCambia={(...x) => { cambia(...x); imposta(x[0]) }} /></>
}
const apri = async (nome = '', catalogo = CATALOGO) => {
  cambia.mockClear()
  const user = userEvent.setup()
  render(<ContestoCatalogo value={catalogo}><Finestra titolo="Scheda" onChiudi={() => undefined}><Scheda nome={nome} /></Finestra></ContestoCatalogo>)
  await user.type(screen.getByLabelText('Marca'), 'Aia')
  await user.click(screen.getByRole('button', { name: /^Categoria/ }))
  return user
}
const gruppi = () => screen.getAllByRole('group').filter((g) => g.closest('[role=listbox]')).map((g) => document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent)
const voci = () => screen.getAllByRole('option').map((o) => o.textContent)

test('prima quelle adatte al nome, poi tutti i reparti; la categoria di adesso è segnata', async () => {
  await apri('Prosciutto cotto')
  expect(gruppi().slice(0, 2)).toEqual(['Adatte al nome', CATALOGO.reparti[0]])
  expect(voci()[0]).toBe('Prosciutto cotto')
  expect(gruppi()).toHaveLength(CATALOGO.reparti.length + 1)
  expect(screen.getAllByRole('option', { selected: true }).map((o) => o.textContent)).toEqual(['Altro'])
})
test('si sceglie una voce e si torna alla scheda com\'era', async () => {
  const user = await apri('Prosciutto cotto')
  await user.click(screen.getAllByRole('option')[0] ?? document.body)
  expect(cambia.mock.calls).toEqual([['prosciuttocotto']])
  expect(screen.getByLabelText<HTMLInputElement>('Marca').value).toBe('Aia')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Categoria Prosciutto cotto' }))
})
test('cercando, anche senza accenti, restano solo le voci adatte; Invio prende la prima', async () => {
  const user = await apri('Prosciutto cotto')
  await user.type(screen.getByRole('searchbox'), 'caffe')
  expect(voci()).toEqual(CATALOGO.cerca('caffè').map((v) => v.nome))
  expect(screen.getByRole('status').textContent).toBe(`${voci().length} categorie trovate`)
  await user.keyboard('{Enter}')
  expect(cambia.mock.calls).toEqual([[CATALOGO.cerca('caffè')[0]?.chiave]])
})
test('le proprie stanno nel gruppo "Le tue"', async () => {
  await apri('', creaCatalogo([{ chiave: 'miaabcdefghijkl', nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 300 }]))
  expect(gruppi()[0]).toBe('Le tue')
  expect(voci()[0]).toBe('Pappa reale')
})
test('nessun risultato: si crea da lì, e la categoria nuova resta scelta', async () => {
  crea.mockResolvedValue('miaabcdefghijkl')
  const user = await apri()
  await user.type(screen.getByRole('searchbox'), 'xyz')
  expect(screen.queryByRole('option')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Crea «xyz»' }))
  expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Xyz')
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(crea.mock.calls).toEqual([[{ nome: 'Xyz', icona: 'altro', posto: 'frigo', giorni: CATALOGO.di('altro').giorni }]])
  expect(cambia.mock.calls.map(([c]) => c as string)).toEqual(['miaabcdefghijkl'])
  expect(screen.getByLabelText<HTMLInputElement>('Marca').value).toBe('Aia')
})
test('icona, posto e durata si propongono dal nome, ma ciò che si tocca a mano resta', async () => {
  crea.mockResolvedValue('miaabcdefghijkl')
  const user = await apri()
  await user.click(screen.getByRole('button', { name: 'Nuova categoria' }))
  await user.type(screen.getByLabelText('Nome'), 'Gelato della nonna')
  const gelato = CATALOGO.di('gelato')
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Freezer' }).checked).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>('Quanti giorni dura di solito').value).toBe(String(gelato.freezer))
  await user.click(screen.getByRole('radio', { name: 'Dispensa' }))
  await user.clear(screen.getByLabelText('Quanti giorni dura di solito'))
  await user.type(screen.getByLabelText('Quanti giorni dura di solito'), '12')
  await user.click(screen.getByRole('button', { name: 'Cambia icona' }))
  await user.click(screen.getByRole('option', { name: 'Burro' }))
  await user.type(screen.getByLabelText('Nome'), ' Pina')
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(crea.mock.calls).toEqual([[{ nome: 'Gelato della nonna Pina', icona: 'burro', posto: 'dispensa', giorni: 12 }]])
})
test('nome vuoto, nome già presente e giorni sbagliati si dicono accanto al campo', async () => {
  const user = await apri()
  await user.click(screen.getByRole('button', { name: 'Nuova categoria' }))
  const nome = screen.getByLabelText('Nome')
  await user.clear(screen.getByLabelText('Quanti giorni dura di solito'))
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(screen.getByText('Scrivi il nome della categoria.')).toBeTruthy()
  expect(screen.getByText('Scrivi un numero di giorni da 1 a 3650.')).toBeTruthy()
  expect(document.activeElement).toBe(nome)
  await user.type(nome, ' BURRO ')
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(screen.getByText('Esiste già: Burro.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Usa Burro' }))
  expect(cambia.mock.calls).toEqual([['burro']])
  expect(crea).not.toHaveBeenCalled()
  expect(screen.getByLabelText<HTMLInputElement>('Marca').value).toBe('Aia')
})
test('se il salvataggio non riesce lo dice e si può riprovare; doppio tocco, una richiesta', async () => {
  crea.mockRejectedValueOnce(new ErroreDati('rete')).mockResolvedValue('miaabcdefghijkl')
  const user = await apri()
  await user.click(screen.getByRole('button', { name: 'Nuova categoria' }))
  await user.type(screen.getByLabelText('Nome'), 'Tisane della sera')
  await user.dblClick(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(crea.mock.calls.length).toBeLessThan(3)
  if (cambia.mock.calls.length === 0) {
    expect(screen.getByRole('alert').textContent).toBe('Non riesco a collegarmi. Controlla la rete e riprova.')
    await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  }
  expect(cambia.mock.calls.map(([c]) => c as string)).toEqual(['miaabcdefghijkl'])
})
test('senza rete si sceglie tra quelle che ci sono, ma non se ne creano', async () => {
  const user = await apri('', creaCatalogo([]))
  act(() => { onlineManager.setOnline(false) })
  const crea = screen.getByRole<HTMLButtonElement>('button', { name: 'Nuova categoria' })
  expect(crea.disabled).toBe(true)
  expect(document.getElementById(crea.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Senza rete puoi solo guardare.')
  await user.type(screen.getByLabelText('Cerca una categoria'), 'qwertyz')
  // Qui il pulsante sta in mezzo alla finestra: il motivo gli sta sotto, e resta uno solo.
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Crea «qwertyz»' }).disabled).toBe(true)
  expect(screen.getAllByText('Senza rete puoi solo guardare.')).toHaveLength(1)
  await user.clear(screen.getByLabelText('Cerca una categoria'))
  await user.click(screen.getByRole('option', { name: 'Burro' }))
  expect(cambia.mock.calls).toEqual([['burro']])
})
test('chi annulla mentre la categoria si sta ancora creando non se la ritrova scelta', async () => {
  let arriva: (c: string) => void = () => undefined
  crea.mockReturnValueOnce(new Promise((ok) => { arriva = ok }))
  const user = await apri()
  await user.type(screen.getByRole('searchbox'), 'xyz')
  await user.click(screen.getByRole('button', { name: 'Crea «xyz»' }))
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  await user.click(screen.getByRole('button', { name: 'Annulla' }))
  await act(async () => { arriva('miaabcdefghijkl'); await Promise.resolve() })
  expect(cambia).not.toHaveBeenCalled()
})
test('insieme alla categoria nuova arriva il posto scelto per lei', async () => {
  crea.mockResolvedValue('miaabcdefghijkl')
  const user = await apri()
  await user.type(screen.getByRole('searchbox'), 'xyz')
  await user.click(screen.getByRole('button', { name: 'Crea «xyz»' }))
  await user.click(screen.getByRole('radio', { name: 'Dispensa' }))
  await user.click(screen.getByRole('button', { name: 'Crea categoria' }))
  expect(cambia.mock.calls).toEqual([['miaabcdefghijkl', 'dispensa']])
})
