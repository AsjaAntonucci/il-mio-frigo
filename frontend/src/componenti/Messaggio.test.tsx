import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Bottone } from './Bottone.tsx'
import { ProviderMessaggio, useMessaggio } from './Messaggio.tsx'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })
const passa = (ms: number) => { act(() => { vi.advanceTimersByTime(ms) }) }
const testo = () => screen.getByRole('status').textContent

function Pagina({ ripristina }: { ripristina?: () => void }) {
  const avvisa = useMessaggio()
  return <><Bottone tipo="conferma" onClick={() => { avvisa('Latte: consumato', ripristina) }}>Consumato</Bottone><Bottone tipo="neutro" onClick={() => { avvisa('Salvato') }}>Salva</Bottone></>
}
const mostra = (ripristina?: () => void) => { render(<ProviderMessaggio><Pagina {...(ripristina ? { ripristina } : {})} /></ProviderMessaggio>) }
const tocca = (nome: string) => { fireEvent.click(screen.getByRole('button', { name: nome })) }

test('senza "Ripristina" resta 3,5 secondi', () => {
  mostra()
  expect(testo()).toBe('')
  tocca('Consumato')
  expect(testo()).toBe('Latte: consumato')
  passa(3400)
  expect(testo()).toBe('Latte: consumato')
  passa(200)
  expect(testo()).toBe('')
})
test('con "Ripristina" resta 8 secondi', () => {
  mostra(vi.fn())
  tocca('Consumato')
  passa(7900)
  expect(testo()).toBe('Latte: consumatoRipristina')
  passa(200)
  expect(testo()).toBe('')
})
test('due tocchi veloci ripristinano una volta sola', () => {
  const ripristina = vi.fn()
  mostra(ripristina)
  tocca('Consumato')
  const b = screen.getByRole('button', { name: 'Ripristina' })
  act(() => { b.click(); b.click() })
  expect(ripristina).toHaveBeenCalledOnce()
  expect(testo()).toBe('')
})
test('un messaggio nuovo prende il posto del vecchio e riparte da capo', () => {
  mostra(vi.fn())
  tocca('Consumato')
  passa(7000)
  tocca('Salva')
  expect(testo()).toBe('Salvato')
  passa(3000)
  expect(testo()).toBe('Salvato')
})
