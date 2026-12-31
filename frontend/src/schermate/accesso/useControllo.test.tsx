import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { caricaTurnstile, type Turnstile } from '@/dati/turnstile.ts'
import { useControllo } from './useControllo.ts'

vi.mock('@/dati/turnstile.ts', () => ({ caricaTurnstile: vi.fn() }))
const render = vi.fn<Turnstile['render']>(() => 'id')
beforeEach(() => { vi.mocked(caricaTurnstile).mockReset().mockResolvedValue({ render, reset: vi.fn(), remove: vi.fn() }); render.mockClear() })
afterEach(() => { vi.unstubAllEnvs() })

const monta = async () => {
  const { result } = renderHook(() => useControllo())
  await act(async () => { result.current.riquadro(document.createElement('div')); await Promise.resolve() })
  return result
}

test("senza chiave non si chiama Cloudflare e l'invio parte subito", async () => {
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', '')
  const r = await monta()
  expect(await r.current.chiedi()).toBe('')
  expect(caricaTurnstile).not.toHaveBeenCalled()
  expect(r.current.fallito).toBe(false)
})
test('con la chiave si aspetta il gettone', async () => {
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', 'chiave')
  const r = await monta()
  expect(render).toHaveBeenCalledOnce()
  render.mock.calls[0]?.[1].callback('gettone')
  expect(await r.current.chiedi()).toBe('gettone')
})
