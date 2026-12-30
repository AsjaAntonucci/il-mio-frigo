import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Avanzamento } from './Avanzamento.tsx'

test('barra con nome, elenco dei passi e annuncio di quello in corso', () => {
  const { rerender } = render(<Avanzamento voci={[{ testo: 'Leggo il codice', stato: 'fatto', nota: '123' }, { testo: 'Cerco nel database', stato: 'ora' }, { testo: 'Compilo i campi', stato: 'attesa' }]} />)
  const barra = screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Avanzamento' })
  expect([barra.max, barra.value > 1 && barra.value < 2]).toEqual([3, true])
  expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['Leggo il codice, fatto: 123', 'Cerco nel database, in corso', 'Compilo i campi, da fare'])
  expect(screen.getByRole('status').textContent).toBe('Cerco nel database')
  rerender(<Avanzamento voci={[{ testo: 'Leggo il codice', stato: 'fatto' }, { testo: 'Cerco nel database', stato: 'fermo', nota: 'Internet non risponde' }]} />)
  expect(screen.getByRole('status').textContent).toBe('Cerco nel database: Internet non risponde')
  expect(barra.value).toBe(1)
})
test('finito: la barra è piena', () => {
  render(<Avanzamento voci={[{ testo: 'Leggo il codice', stato: 'fatto' }, { testo: 'Compilo i campi', stato: 'fatto' }]} />)
  const barra = screen.getByRole<HTMLProgressElement>('progressbar')
  expect(barra.value).toBe(barra.max)
  expect(screen.getByRole('status').textContent).toBe('Compilo i campi')
})
