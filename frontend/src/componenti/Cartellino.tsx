import { type DataIso, etichettaBreve, etichettaScadenza, statoScadenza } from '@/dominio/date.ts'

interface Proprieta {
  /** Null se non si sa ancora. */
  scadenza: DataIso | null
  oggi: DataIso
  /** Con la data intera: nel dettaglio e nella scheda. */
  esteso?: boolean
}

/** Il cartellino sul bordo del ripiano. */
export function Cartellino({ scadenza, oggi, esteso = false }: Proprieta) {
  if (scadenza === null) return <span className="cartellino" data-tono="vuoto">Scadenza?</span>
  const testo = esteso ? etichettaScadenza(scadenza, oggi) : etichettaBreve(scadenza, oggi)
  const scaduto = statoScadenza(scadenza, oggi) === 'scaduto'
  return (
    <span className="cartellino" data-tono={scaduto ? 'scaduto' : scadenza === oggi ? 'oggi' : undefined}>
      {/* Il ripiano dice già "Scaduti": la parola resta per chi ascolta lo schermo. */}
      {scaduto ? <><span className="sr-only">Scaduto </span>{testo.replace(/^Scaduto da/, 'Da')}</> : testo}
    </span>
  )
}
