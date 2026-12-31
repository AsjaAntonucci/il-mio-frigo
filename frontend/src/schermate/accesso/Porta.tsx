import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { VersioneNuova } from '@/componenti/VersioneNuova.tsx'
import { useSessione } from '@/dati/sessione.tsx'
import { DURATE, muovi } from '@/lib/movimento.ts'

const APERTA = 'perspective(1800px) rotateY(-100deg)', CHIUSA = 'perspective(1800px) rotateY(0deg)'
/** Chi esce vede la porta richiudersi: lo segna PortaCheSiMuove, lo usa la prima Porta che compare. */
let daChiudere = false

const Maniglia = () => <span className="maniglia" aria-hidden="true" />
const Calamite = () => <><span className="calamita" aria-hidden="true" /><span className="calamita" aria-hidden="true" /></>

/** Chi non è ancora dentro vede la porta del frigo, con un foglio attaccato. */
export function Porta({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const porta = useRef<HTMLDivElement>(null)
  const contenuto = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (daChiudere && porta.current) {
      daChiudere = false
      void muovi(porta.current, [{ transform: APERTA, opacity: 0 }, { transform: APERTA, opacity: 1, offset: 0.01 }, { transform: CHIUSA, opacity: 1 }], 0.5, { easing: 'cubic-bezier(0.3, 0, 0.3, 1)' })
    }
  }, [])
  const prima = useRef(pathname)
  useEffect(() => {
    if (prima.current === pathname) return
    prima.current = pathname
    porta.current?.scrollTo(0, 0)
    if (document.activeElement === document.body) contenuto.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div ref={porta} className="porta">
      <VersioneNuova />
      <div className="congelatore"><p>Il mio frigo</p><Maniglia /></div>
      <main ref={contenuto} tabIndex={-1} className="sportello">
        <div className="appeso"><Calamite />{children}</div>
        <div className="attaccati" aria-hidden="true">{(['pomodori', 'latte', 'banane', 'formaggio', 'uova', 'carote'] as const).map((c) => <IconaProdotto key={c} nome="" categoria={c} misura="ripiano" />)}</div>
        <Maniglia />
      </main>
    </div>
  )
}

/** Appena si entra, una copia della porta si apre sopra il frigo, che intanto si può già usare. */
export function PortaCheSiMuove() {
  const { stato } = useSessione()
  const [visto, segna] = useState(stato)
  const [giro, imposta] = useState<{ n: number; apre: boolean } | null>(null)
  if (stato !== visto) {
    segna(stato)
    if (visto !== 'attesa') imposta({ n: (giro?.n ?? 0) + 1, apre: stato === 'dentro' })
  }
  const chiude = giro?.apre === false
  useLayoutEffect(() => { if (chiude) daChiudere = true }, [chiude])
  return giro?.apre ? <Copia key={giro.n} onFine={() => { imposta(null) }} /> : null
}

function Copia({ onFine }: { onFine: () => void }) {
  const copia = useRef<HTMLDivElement>(null)
  const fine = useRef(onFine)
  useLayoutEffect(() => {
    let viva = true
    if (copia.current) {
      void muovi(copia.current, [{ transform: CHIUSA, opacity: 1 }, { transform: APERTA, opacity: 1, offset: 0.99 }, { transform: APERTA, opacity: 0 }], DURATE.porta, { easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }).then(() => { if (viva) fine.current() })
    }
    return () => { viva = false }
  }, [])
  return (
    <div ref={copia} data-porta="" inert aria-hidden="true" className="porta">
      <div className="congelatore"><Maniglia /></div>
      <div className="sportello"><div className="appeso"><Calamite /></div><Maniglia /></div>
    </div>
  )
}
