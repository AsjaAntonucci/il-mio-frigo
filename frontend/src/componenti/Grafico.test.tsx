import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Grafico } from './Grafico.tsx'

const MESI = [['2026-07', 6, 24], ['2026-08', 0, 0], ['2026-09', 5, 1], ['2026-10', 1, 3], ['2026-11', 3, 27], ['2026-12', 2, 31]].map(([mese, buttati, consumati]) => ({ mese: String(mese), buttati: Number(buttati), consumati: Number(consumati) }))

test('si legge senza vederlo: ogni colonna dice mese e numeri; si parte dal mese in corso', () => {
  render(<Grafico mesi={MESI} />)
  const nomi = ['Luglio: 6 buttati, 24 consumati', 'Agosto: 0 buttati, 0 consumati', 'Settembre: 5 buttati, 1 consumato', 'Ottobre: 1 buttato, 3 consumati', 'Novembre: 3 buttati, 27 consumati', 'Dicembre: 2 buttati, 31 consumati']
  screen.getAllByRole('button').forEach((b, i) => { expect(b).toBe(screen.getByRole('button', { name: nomi[i] ?? '' })) })
  expect(screen.getByRole('status').textContent).toBe('Dicembre: 2 buttati, 31 consumati')
  expect(screen.getByRole('button', { pressed: true, name: /^Dicembre/ })).toBeTruthy()
})
test('da tastiera si sceglie un altro mese', async () => {
  render(<Grafico mesi={MESI} />)
  await userEvent.tab()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('status').textContent).toBe('Luglio: 6 buttati, 24 consumati')
})
test('senza niente di buttato le colonne non si rompono', () => {
  const { container } = render(<Grafico mesi={MESI.map((m) => ({ ...m, buttati: 0 }))} />)
  expect(container.innerHTML).not.toContain('NaN')
})
