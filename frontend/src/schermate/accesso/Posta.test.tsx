import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { Posta } from './Posta.tsx'

vi.mock('@/dati/supabase.ts', () => ({ supabase: { auth: { resend: vi.fn().mockResolvedValue({ error: null }) } } }))
vi.mock('./useControllo.ts', () => ({ useControllo: () => ({ chiedi: () => Promise.resolve(undefined), riquadro: null }) }))

test('il fuoco va al testo una volta sola: dopo "Invia di nuovo" resta dov\'è', async () => {
  const user = userEvent.setup()
  render(<MemoryRouter><Posta email="anna@example.com" tipo="signup" testo="Ti abbiamo scritto." /></MemoryRouter>)
  expect(document.activeElement).toBe(screen.getByText('Ti abbiamo scritto.'))
  await user.click(screen.getByRole('button', { name: 'Invia di nuovo' }))
  await act(() => Promise.resolve())
  expect(screen.getByRole('status').textContent).toContain('Richiesta inviata di nuovo')
  expect(document.activeElement).not.toBe(screen.getByText('Ti abbiamo scritto.'))
})
