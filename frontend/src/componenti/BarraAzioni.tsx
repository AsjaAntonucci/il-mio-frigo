import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode, useId } from 'react'
import { useSenzaRete } from '@/dati/rete.ts'
import { Bottone, type ProprietaBottone, type TipoBottone } from './Bottone.tsx'

const SINISTRA: readonly TipoBottone[] = ['annulla', 'neutro', 'elimina']
const DESTRA: readonly TipoBottone[] = ['modifica', 'conferma']
export const SOLO_GUARDARE = 'Senza rete puoi solo guardare.'
/** Dove si sta scrivendo o rispondendo a una domanda: ciò che c'è resta, basta aspettare. */
const ASPETTA = 'Manca la rete: aspetta che torni.'

function bottoni(figli: ReactNode): ReactElement<ProprietaBottone>[] {
  return Children.toArray(figli).flatMap((f) => {
    if (isValidElement<{ children?: ReactNode }>(f) && f.type === Fragment) return bottoni(f.props.children)
    if (isValidElement<ProprietaBottone>(f) && f.type === Bottone) return [f]
    throw new Error('BarraAzioni accetta solo <Bottone>')
  })
}

/**
 * Le azioni di una schermata, fisse in basso. L'ordine non dipende da chi la usa:
 * a sinistra ciò che esce o toglie, a destra ciò che cambia o conferma, "conferma" sempre per ultimo.
 * Va messa come ultimo elemento della schermata, o di un modulo che la riempie.
 * Se senza rete si spegne qualche pulsante, sopra c'è scritto perché. Se la schermata lo dice già in alto, "detto" è l'id di quella riga.
 */
export function BarraAzioni({ detto, children }: { detto?: string; children: ReactNode }) {
  const id = useId(), senzaRete = useSenzaRete()
  const tutti = bottoni(children), scrive = (b: ReactElement<ProprietaBottone>) => b.props.rete === true && !b.props.asChild
  if (tutti.length === 0) return null
  const modulo = tutti.some((b) => b.props.tipo === 'annulla')
  const lato = (nome: string, tipi: readonly TipoBottone[], classi: string) => {
    const suoi = tipi.flatMap((t) => tutti.filter((b) => b.props.tipo === t))
    return suoi.length > 0 && (
      <div data-lato={nome} className={`flex min-w-0 gap-3 *:grow ${classi}`}>
        {suoi.map((b, i) => <Fragment key={`${b.props.tipo}-${i}`}>{senzaRete && scrive(b) ? cloneElement(b, { 'aria-describedby': detto ?? id }) : b}</Fragment>)}
      </div>
    )
  }
  return (
    <div
      data-barra=""
      data-modulo={modulo ? '' : undefined}
      className="barra"
    >
      {/* La riga c'è già, vuota: così chi ascolta lo schermo sente quando la rete manca. */}
      {detto === undefined && tutti.some(scrive) && <p id={id} aria-live="polite" data-acceso={senzaRete || undefined} className="motivo">{senzaRete && (modulo ? ASPETTA : SOLO_GUARDARE)}</p>}
      <div className="pulsanti">
        {/* Se non c'è posto si va a capo: "Annulla" e "Chiudi" restano comunque in basso. */}
        {lato('sinistra', SINISTRA, 'flex-wrap-reverse')}
        {lato('destra', DESTRA, 'ml-auto flex-wrap justify-end')}
      </div>
    </div>
  )
}

/** Un pulsante che scrive sul server e sta in mezzo alla pagina, fuori dalla barra: il motivo è subito sotto. */
export function BottoneSolo(proprieta: ProprietaBottone) {
  const id = useId(), senzaRete = useSenzaRete()
  return (
    <div className="grid justify-items-start gap-1.5">
      <Bottone {...proprieta} rete aria-describedby={senzaRete ? id : undefined} />
      {senzaRete && <p id={id} className="font-semibold">{SOLO_GUARDARE}</p>}
    </div>
  )
}
