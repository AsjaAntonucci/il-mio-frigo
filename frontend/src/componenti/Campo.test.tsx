import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Campo, CampoPassword } from './Campo.tsx'

test("errore e aiuto sono legati al campo, l'errore viene per primo", () => {
  const { rerender } = render(<Campo etichetta="Email" aiuto="La usi per accedere" />)
  const c = screen.getByLabelText('Email')
  const descritto = () => (c.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
  expect(descritto()).toEqual(['La usi per accedere'])
  expect(c.getAttribute('aria-invalid')).toBeNull()
  rerender(<Campo etichetta="Email" aiuto="La usi per accedere" errore="Scrivi un'email valida" />)
  expect(descritto()).toEqual(["Scrivi un'email valida", 'La usi per accedere'])
  expect(c.getAttribute('aria-invalid')).toBe('true')
})
test('la password si può mostrare, senza perdere ciò che è scritto', async () => {
  render(<CampoPassword etichetta="Password" autoComplete="new-password" />)
  const c = screen.getByLabelText<HTMLInputElement>('Password')
  await userEvent.type(c, 'segreta')
  expect(c.type).toBe('password')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Mostra la password' }))
  expect([c.type, c.value]).toEqual(['text', 'segreta'])
})
