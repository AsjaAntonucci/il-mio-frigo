import { act, render } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

// Ogni prova riparte da zero, come una pagina appena aperta.
beforeEach(() => { vi.resetModules(); vi.doUnmock('./icone/componi.ts') })
const apri = async () => ({ ...(await import('./IconaProdotto.tsx')), ...(await import('./icone/carica.ts')) })
const disegno = (c: HTMLElement) => c.querySelector('svg')

test('prima che i disegni arrivino il posto è già quello giusto, poi compaiono da soli', async () => {
  const { IconaProdotto, caricaDisegni } = await apri()
  const { container } = render(<IconaProdotto nome="Kiwi" categoria="frutta" misura={56} />)
  expect(disegno(container)?.innerHTML).toBe('')
  expect(disegno(container)?.getAttribute('class')).toContain('size-[56px]')
  await act(caricaDisegni)
  expect(disegno(container)?.innerHTML).toContain('<ellipse')
  expect(disegno(container)?.dataset['icona']).toBe('kiwi')
})
test('se il file non arriva resta lo spazio vuoto, e si riprova al ritorno sull\'app', async () => {
  let rotto = true
  vi.doMock('./icone/componi.ts', () => { if (rotto) throw new Error('rete'); return { disegnoDi: () => '<path d="M0 0"/>' } })
  const { IconaProdotto, caricaDisegni } = await apri()
  const { container } = render(<IconaProdotto nome="Latte" categoria="latte" />)
  await act(caricaDisegni)
  expect(disegno(container)?.innerHTML).toBe('')
  rotto = false
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.waitFor(() => { expect(disegno(container)?.innerHTML).toContain('<path') }) })
})
test("l'icona scelta a mano vince sul nome; una che non si conosce no", async () => {
  const { IconaProdotto } = await apri()
  const { container } = render(<><IconaProdotto nome="Zucchine" categoria="verdura" /><IconaProdotto nome="Zucchine" categoria="verdura" icona="carote" /><IconaProdotto nome="Zucchine" categoria="verdura" icona="futura" /></>)
  const svg = Array.from(container.querySelectorAll('svg'))
  expect(svg.map((s) => s.dataset['icona'])).toEqual(['zucchine', 'carote', 'zucchine'])
  expect(svg.every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true)
})
