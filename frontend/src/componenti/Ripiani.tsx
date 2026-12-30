import { memo, useRef } from 'react'
import type { Articolo } from '@/dominio/articolo.ts'
import { type DataIso, statoScadenza } from '@/dominio/date.ts'
import { useRiordino } from './riordina.ts'
import { Ripiano } from './Ripiano.tsx'

const NESSUNO: readonly string[] = []
interface Proprieta {
  articoli: readonly Articolo[]
  oggi: DataIso
  onApri: (a: Articolo) => void
  filtrato: boolean
  /** Prodotti appena aggiunti: si posano sul ripiano. */
  nuovi?: readonly string[]
}

/** I tre ripiani del frigo. */
export const Ripiani = memo(function Ripiani({ articoli, oggi, onApri, filtrato, nuovi = NESSUNO }: Proprieta) {
  const riquadro = useRef<HTMLDivElement>(null)
  useRiordino(riquadro, articoli, nuovi)
  // Con un filtro "Niente nei prossimi 3 giorni" farebbe pensare a tutto il frigo.
  const presto = !filtrato || articoli.some((a) => statoScadenza(a.scadenza, oggi) === 'presto')
  const comuni = { articoli, oggi, onApri }
  return <div ref={riquadro} className="ripiani"><Ripiano stato="scaduto" {...comuni} />{presto && <Ripiano stato="presto" {...comuni} />}<Ripiano stato="bene" {...comuni} /></div>
})
