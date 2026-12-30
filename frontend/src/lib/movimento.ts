/** Secondi. Nessun movimento fa aspettare: ciò che sta sotto si può usare subito. */
export const DURATE = { breve: 0.12, uscita: 0.2, normale: 0.26, arrivo: 0.38, porta: 0.7 } as const
/** Parte veloce e si posa piano. */
export const ARRIVO = 'cubic-bezier(0.16, 1, 0.3, 1)'

/** Chi ha chiesto meno movimento. */
export const calmo = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Muove un elemento con le animazioni del browser. Con "riduci movimento" resta solo la dissolvenza, se c'è.
 * Finisce sempre: anche se l'elemento sparisce prima, o se il browser non sa animare.
 */
export async function muovi(elemento: Element, passi: Keyframe[], secondi: number, altro: KeyframeAnimationOptions = {}): Promise<void> {
  if (typeof elemento.animate !== 'function') return
  let opzioni: KeyframeAnimationOptions = { easing: ARRIVO, ...altro, duration: secondi * 1000 }
  if (calmo()) {
    if (!passi.some((p) => 'opacity' in p)) return
    passi = passi.map((p) => ({ opacity: p['opacity'] ?? 1 }))
    opzioni = { duration: DURATE.breve * 1000, ...(altro.fill ? { fill: altro.fill } : {}) }
  }
  await elemento.animate(passi, opzioni).finished.catch(() => undefined)
}
