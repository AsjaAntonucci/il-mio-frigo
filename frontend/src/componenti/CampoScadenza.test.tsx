import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { CampoScadenza } from './CampoScadenza.tsx'

const cambia = vi.fn()
function Prova({ da = null, stimataDa = false, errore }: { da?: string | null; stimataDa?: boolean; errore?: string }) {
  const [v, imposta] = useState<{ data: string | null; stimata: boolean }>({ data: da, stimata: stimataDa })
  return <CampoScadenza valore={v.data} stimata={v.stimata} tipica="2027-01-06" oggi="2026-12-30" errore={errore} onCambia={(data, stimata) => { cambia(data, stimata); imposta({ data, stimata }) }} />
}
const monta = (p: Parameters<typeof Prova>[0] = {}) => { cambia.mockClear(); render(<Prova {...p} />); return userEvent.setup() }
const campo = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Scadenza' })
const letta = () => screen.getByRole('status').textContent

test('parte vuoto, con la tastiera dei numeri e senza una data già decisa', () => {
  monta()
  expect(campo().value).toBe('')
  expect(campo().inputMode).toBe('numeric')
  expect(cambia).not.toHaveBeenCalled()
})
test('solo mese e anno: si legge il giorno che vale', async () => {
  const user = monta()
  await user.type(campo(), '112028')
  expect(campo().value).toBe('11/2028')
  expect(letta()).toBe('Fine mese: 30 novembre 2028')
  expect(cambia).toHaveBeenLastCalledWith('2028-11-30', false)
})
test('a metà non è ancora una data, e non è ancora un errore', async () => {
  const user = monta()
  await user.type(campo(), '3112')
  expect(campo().value).toBe('31/12')
  expect(campo().getAttribute('aria-invalid')).toBeNull()
  expect(cambia).toHaveBeenLastCalledWith(null, false)
  await user.type(campo(), '27')
  expect(letta()).toBe('31 dicembre 2027')
})
test('una data che non esiste si dice subito', async () => {
  const user = monta()
  await user.type(campo(), '310227')
  expect(screen.getByText('Questa data non esiste. Ricontrolla i numeri.')).toBeTruthy()
  expect(campo().getAttribute('aria-invalid')).toBe('true')
  expect(cambia).toHaveBeenLastCalledWith(null, false)
})
test('già scaduto: lo dice e lascia salvare', async () => {
  const user = monta()
  await user.type(campo(), '29122026')
  expect(letta()).toBe('29 dicembre 2026. Già scaduto')
  expect(cambia).toHaveBeenLastCalledWith('2026-12-29', false)
})
test('data tipica: segna stimata; riscrivere una cifra la toglie', async () => {
  const user = monta()
  await user.click(screen.getByRole('button', { name: 'Non la trovi? Usa la data tipica: 6 gen 2027' }))
  expect(cambia).toHaveBeenLastCalledWith('2027-01-06', true)
  expect(campo().value).toBe('06/01/2027')
  expect(letta()).toBe('6 gennaio 2027, data stimata')
  await user.type(campo(), '{Backspace}8')
  expect(cambia).toHaveBeenLastCalledWith('2028-01-06', false)
  expect(letta()).toBe('6 gennaio 2028')
})
test('cancellando non ricompaiono barre', async () => {
  const user = monta()
  await user.type(campo(), '311227{Backspace}{Backspace}')
  expect(campo().value).toBe('31/12')
  await user.type(campo(), '{Backspace}{Backspace}{Backspace}')
  expect(campo().value).toBe('3')
  await user.type(campo(), '{Backspace}')
  expect(campo().value).toBe('')
})
test('correggendo in mezzo il testo resta com\'è e il cursore al suo posto; uscendo si rimette in ordine', async () => {
  const user = monta({ da: '2027-02-05' })
  await user.click(campo())
  campo().setSelectionRange(3, 5)
  await user.keyboard('1')
  expect([campo().value, campo().selectionStart]).toEqual(['05/1/2027', 4])
  expect(cambia).toHaveBeenLastCalledWith('2027-01-05', false)
  await user.keyboard('1')
  expect([campo().value, campo().selectionStart]).toEqual(['05/11/2027', 5])
  campo().setSelectionRange(0, 1)
  await user.keyboard('{Backspace}')
  expect(campo().value).toBe('5/11/2027')
  await user.tab()
  expect(campo().value).toBe('05/11/2027')
  expect(cambia).toHaveBeenLastCalledWith('2027-11-05', false)
})
test('con una data già presente si parte da quella; il calendario del telefono la cambia', () => {
  monta({ da: '2027-03-05', stimataDa: true })
  expect(campo().value).toBe('05/03/2027')
  expect(letta()).toBe('5 marzo 2027, data stimata')
  const calendario = document.querySelector<HTMLInputElement>('input[type=date]')
  expect(calendario?.value).toBe('2027-03-05')
  if (calendario) fireEvent.change(calendario, { target: { value: '2027-04-10' } })
  expect(campo().value).toBe('10/04/2027')
  expect(cambia).toHaveBeenLastCalledWith('2027-04-10', false)
})
test('il pulsante apre il calendario; dove non si può, ci si va con il cursore', async () => {
  const user = monta(), apri = vi.fn()
  const calendario = document.querySelector<HTMLInputElement>('input[type=date]')
  if (!calendario) throw new Error('manca')
  Object.assign(calendario, { showPicker: apri })
  await user.click(screen.getByRole('button', { name: 'Scegli dal calendario' }))
  expect(apri).toHaveBeenCalledOnce()
  apri.mockImplementation(() => { throw new Error('non qui') })
  await user.click(screen.getByRole('button', { name: 'Scegli dal calendario' }))
  expect(document.activeElement).toBe(calendario)
})
test('errore da fuori: sotto il campo, e il campo lo annuncia', () => {
  monta({ errore: 'Scrivi la scadenza.' })
  const nota = campo().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')
  expect(nota).toContain('Scrivi la scadenza.')
  expect(campo().getAttribute('aria-invalid')).toBe('true')
})
