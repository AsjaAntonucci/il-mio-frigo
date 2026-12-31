import { onlineManager } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { RICETTE } from '@/dominio/ricette.ts'
import { Ricetta } from './Ricetta.tsx'

vi.mock('@/dati/articoli.ts', () => ({ useArticoli: () => ({ articoli: [], stato: 'vecchio', errore: null, aggiornatoIl: Date.now(), riprova: () => undefined }) }))
vi.mock('@/dati/spesa.ts', () => ({ aggiungiAllaSpesa: vi.fn(), useSpesa: () => ({ voci: [], stato: 'vecchio', errore: null, aggiornatoIl: 1, riprova: () => undefined }) }))

test('senza rete la ricetta si legge, "Metti nella spesa" si spegne e il perché è lì sotto', () => {
  onlineManager.setOnline(true)
  render(<ProviderMessaggio><MemoryRouter initialEntries={[`/ricette/${RICETTE[0]?.id ?? ''}`]}><Routes><Route path="/ricette/:id" element={<Ricetta />} /></Routes></MemoryRouter></ProviderMessaggio>)
  const metti = screen.getByRole<HTMLButtonElement>('button', { name: /^Metti nella spesa/ })
  expect(metti.disabled).toBe(false)
  act(() => { onlineManager.setOnline(false) })
  expect(metti.disabled).toBe(true)
  const motivo = screen.getByText('Senza rete puoi solo guardare.')
  expect([metti.nextElementSibling, metti.getAttribute('aria-describedby')]).toEqual([motivo, motivo.id])
  act(() => { onlineManager.setOnline(true) })
})
