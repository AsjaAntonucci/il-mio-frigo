import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Bottone, type ProprietaBottone, type TipoBottone } from './Bottone.tsx'

const SINISTRA: readonly TipoBottone[] = ['annulla', 'neutro', 'elimina']
const DESTRA: readonly TipoBottone[] = ['modifica', 'conferma']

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
 */
export function BarraAzioni({ children }: { children: ReactNode }) {
  const tutti = bottoni(children)
  if (tutti.length === 0) return null
  const lato = (nome: string, tipi: readonly TipoBottone[], classi: string) => {
    const suoi = tipi.flatMap((t) => tutti.filter((b) => b.props.tipo === t))
    return suoi.length > 0 && (
      <div data-lato={nome} className={`flex min-w-0 gap-3 *:grow ${classi}`}>
        {suoi.map((b, i) => <Fragment key={`${b.props.tipo}-${i}`}>{b}</Fragment>)}
      </div>
    )
  }
  return (
    <div
      data-barra=""
      data-modulo={tutti.some((b) => b.props.tipo === 'annulla') ? '' : undefined}
      className="barra"
    >
      {/* Se non c'è posto si va a capo: "Annulla" e "Chiudi" restano comunque in basso. */}
      {lato('sinistra', SINISTRA, 'flex-wrap-reverse')}
      {lato('destra', DESTRA, 'ml-auto flex-wrap justify-end')}
    </div>
  )
}
