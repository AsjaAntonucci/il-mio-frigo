import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Bottone } from './Bottone.tsx'
import { Stato } from './Stato.tsx'

test.each([['caricamento', 'status'], ['senza-rete', 'status'], ['errore', 'alert']] as const)('%s viene annunciato', (tipo, ruolo) => {
  render(<Stato tipo={tipo} titolo="Titolo" testo="Che cosa fare" />)
  expect(screen.getByRole(ruolo).textContent).toBe('TitoloChe cosa fare')
})
test('un elenco vuoto non interrompe chi ascolta', () => {
  render(<Stato tipo="vuoto" titolo="Il frigo è vuoto" testo="Aggiungi il primo prodotto." />)
  expect(screen.queryByRole('alert') ?? screen.queryByRole('status')).toBeNull()
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Il frigo è vuoto')
})
test("l'azione sta nella barra in basso, come in ogni schermata", () => {
  const { container } = render(<Stato tipo="errore" titolo="Titolo" testo="Testo" azione={<Bottone tipo="conferma">Riprova</Bottone>} />)
  expect(container.querySelector('[data-barra] button')?.textContent).toBe('Riprova')
  expect(screen.getByRole('alert').contains(screen.getByRole('button'))).toBe(false)
})
