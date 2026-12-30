import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Articolo } from '@/dominio/articolo.ts'
import { Ripiani } from './Ripiani.tsx'

const OGGI = '2026-12-30'
const prodotto = (id: string): Articolo => ({
  id, nome: id, marca: '', formato: '', descrizione: '', categoria: 'latte', icona: null, posto: 'frigo', scadenza: '2027-01-10', stimata: false, quantita: 1,
} as Articolo)
const mossi: string[] = []
beforeEach(() => {
  mossi.length = 0
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.getAnimations = () => []
  Element.prototype.animate = function (this: Element) { mossi.push(`${this.closest<HTMLElement>('[data-id]')?.dataset['id'] ?? ''} ${this.tagName}`); return { finished: Promise.resolve() } as unknown as Animation }
})
afterEach(() => {
  vi.unstubAllGlobals()
  for (const f of ['animate', 'getAnimations', 'scrollIntoView'] as const) Reflect.deleteProperty(Element.prototype, f)
})
const ripiani = (ids: string[], nuovi: string[]) => <Ripiani articoli={ids.map(prodotto)} oggi={OGGI} onApri={() => undefined} filtrato={false} nuovi={nuovi} />

test('alla prima volta sta tutto fermo; si posa solo il prodotto appena aggiunto, una volta sola', () => {
  const nuovi = ['b'], { rerender } = render(ripiani(['a', 'b'], nuovi))
  expect(mossi).toEqual(['b svg', 'b SPAN'])
  rerender(ripiani(['a', 'b'], nuovi))
  expect(mossi).toHaveLength(2)
})
test('se il prodotto nuovo arriva dopo dal server, si posa quando arriva', () => {
  const nuovi = ['b'], { rerender } = render(ripiani(['a'], nuovi))
  expect(mossi).toEqual([])
  rerender(ripiani(['a', 'b'], nuovi))
  expect(mossi).toEqual(['b svg', 'b SPAN'])
})
