import { type RefObject, useLayoutEffect, useRef } from 'react'
import { DURATE, muovi } from '@/lib/movimento.ts'

/** Con più prodotti di così si cambia e basta: muoverli tutti rallenterebbe i telefoni. */
const MASSIMO = 60
interface Posti { larga: number; dove: Map<string, readonly [x: number, y: number]> }

/** Il prodotto scende sul ripiano, poi arriva il cartellino. */
function posa(voce: Element, n: number) {
  const icona = voce.querySelector('svg'), cartellino = voce.querySelector('.cartellino'), delay = Math.min(n, 5) * 60
  if (icona) void muovi(icona, [{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'translateY(0) scale(1.05, 0.94)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }], 0.42, { delay, fill: 'backwards', easing: 'cubic-bezier(0.4, 0, 0.6, 1)' })
  if (cartellino) void muovi(cartellino, [{ transform: 'perspective(200px) rotateX(-90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], DURATE.normale, { delay: delay + 280, fill: 'backwards' })
}

/** Dov'è adesso per gli occhi, se si sta già spostando. */
function spostato(voce: Element): readonly [number, number] {
  if (voce.getAnimations().length === 0) return [0, 0]
  const m = new DOMMatrixReadOnly(getComputedStyle(voce).transform)
  return [m.e, m.f]
}

/**
 * Quando l'elenco cambia, chi c'era scorre al posto nuovo e chi arriva si posa dall'alto. Alla prima volta tutto sta fermo,
 * tranne i "nuovi": quelli appena aggiunti, che si posano anche se la lettura dal server arriva dopo.
 */
export function useRiordino(riquadro: RefObject<HTMLElement | null>, elenco: unknown, nuovi: readonly string[]) {
  const prima = useRef<Posti | null>(null)
  const attesi = useRef(new Set<string>())
  useLayoutEffect(() => { attesi.current = new Set(nuovi) }, [nuovi])
  useLayoutEffect(() => {
    const r = riquadro.current
    if (!r || typeof r.animate !== 'function') return
    const voci = Array.from(r.querySelectorAll<HTMLElement>('[data-id]')), vecchi = prima.current
    let n = 0
    const scende = new Set<string>()
    for (const v of voci) {
      const id = v.dataset['id'] ?? ''
      if (!attesi.current.delete(id)) continue
      if (n === 0) v.scrollIntoView({ block: 'center' })
      scende.add(id)
      posa(v, n++ + 2)
    }
    if (voci.length > MASSIMO) { prima.current = null; return }
    const posti: Posti = { larga: r.clientWidth, dove: new Map(voci.map((v) => [v.dataset['id'] ?? '', [v.offsetLeft, v.offsetTop]])) }
    prima.current = posti
    // Girato il telefono le posizioni di prima non valgono più.
    if (!vecchi || vecchi.larga !== posti.larga) return
    for (const v of voci) {
      const id = v.dataset['id'] ?? '', da = vecchi.dove.get(id), a = posti.dove.get(id)
      if (scende.has(id) || !a) continue
      if (!da) { posa(v, n++); continue }
      const [sx, sy] = spostato(v), x = da[0] + sx - a[0], y = da[1] + sy - a[1]
      if (Math.abs(x) > 1 || Math.abs(y) > 1) void muovi(v, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], DURATE.arrivo)
    }
  }, [riquadro, elenco])
}
