import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react'
import { Bottone } from './Bottone.tsx'

const CON_RIPRISTINA = 8000, SENZA = 3500
type Avvisa = (testo: string, ripristina?: () => void) => void
interface Avviso { id: number; testo: string; ripristina: (() => void) | undefined }

const Contesto = createContext<Avvisa | null>(null)
/** Dice che cosa è appena successo. Con una funzione offre "Ripristina". */
export function useMessaggio(): Avvisa {
  const a = use(Contesto)
  if (!a) throw new Error('useMessaggio va usata dentro <ProviderMessaggio>')
  return a
}

export function ProviderMessaggio({ children }: { children: ReactNode }) {
  const [avviso, imposta] = useState<Avviso | null>(null)
  const conto = useRef(0)
  const avvisa = useCallback<Avvisa>((testo, ripristina) => { imposta({ id: ++conto.current, testo, ripristina }) }, [])
  useEffect(() => {
    if (!avviso) return
    const timer = setTimeout(() => { imposta(null) }, avviso.ripristina ? CON_RIPRISTINA : SENZA)
    return () => { clearTimeout(timer) }
  }, [avviso])
  return (
    <Contesto value={avvisa}>
      {children}
      {/* Il riquadro c'è sempre, vuoto: così chi ascolta lo schermo sente ogni messaggio che ci entra. */}
      <div role="status" data-messaggio="" className="messaggio">
        {avviso && <Riquadro key={avviso.id} avviso={avviso} onFine={() => { imposta(null) }} />}
      </div>
    </Contesto>
  )
}

function Riquadro({ avviso: { testo, ripristina }, onFine }: { avviso: Avviso; onFine: () => void }) {
  const fatto = useRef(false)
  return (
    <div>
      <span className="wrap-anywhere">{testo}</span>
      {ripristina && <Bottone tipo="modifica" onClick={() => { if (fatto.current) return; fatto.current = true; onFine(); ripristina() }}>Ripristina</Bottone>}
    </div>
  )
}
