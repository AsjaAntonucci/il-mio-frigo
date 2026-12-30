import { useEffect, useRef, useState } from 'react'
import { caricaTurnstile, type Turnstile } from '@/dati/turnstile.ts'

export interface Controllo {
  /** Dove compare il riquadro, se Cloudflare vuole un gesto dalla persona. */
  riquadro: (elemento: HTMLDivElement | null) => void
  fallito: boolean
  /** Un gettone nuovo a ogni invio: valgono una volta sola. Se il controllo non riesce torna null. */
  chiedi: () => Promise<string | null>
  riprova: () => void
}
interface Attivo { turnstile: Turnstile; id: string }

/** Il riquadro largo ha bisogno di 300 px: su un telefono stretto il foglio ne ha meno. */
export const misuraControllo = (larghezza: number): 'flexible' | 'compact' => (larghezza >= 300 ? 'flexible' : 'compact')

/** Anti-bot di Cloudflare. Di solito non si vede. */
export function useControllo(): Controllo {
  const [elemento, riquadro] = useState<HTMLDivElement | null>(null)
  const attivo = useRef<Attivo | null>(null)
  const pronto = useRef<string | null>(null)
  const inAttesa = useRef<((gettone: string | null) => void) | null>(null)
  const [giro, imposta] = useState(0)
  const [fallito, segnaFallito] = useState(false)

  useEffect(() => {
    if (!elemento) return
    let vivo = true
    const errore = () => { if (vivo) { segnaFallito(true); inAttesa.current?.(null); inAttesa.current = null } }
    caricaTurnstile().then((turnstile) => {
      if (!vivo) return
      const id = turnstile.render(elemento, {
        sitekey: import.meta.env.VITE_TURNSTILE_CHIAVE, language: 'it', theme: 'light', size: misuraControllo(elemento.clientWidth), appearance: 'interaction-only',
        callback: (gettone) => {
          if (inAttesa.current) { inAttesa.current(gettone); inAttesa.current = null } else pronto.current = gettone
        },
        'expired-callback': () => { pronto.current = null },
        'error-callback': () => { errore(); return true },
      })
      attivo.current = { turnstile, id }
    }).catch(errore)
    return () => {
      vivo = false
      attivo.current?.turnstile.remove(attivo.current.id)
      attivo.current = null
      pronto.current = null
      inAttesa.current?.(null)
      inAttesa.current = null
    }
  }, [giro, elemento])

  return {
    riquadro,
    fallito,
    chiedi: async () => {
      const gettone = pronto.current ?? (await new Promise<string | null>((ecco) => { inAttesa.current = ecco }))
      pronto.current = null
      if (gettone !== null && attivo.current) attivo.current.turnstile.reset(attivo.current.id)
      return gettone
    },
    riprova: () => { segnaFallito(false); imposta((g) => g + 1) },
  }
}
