import { useLayoutEffect, useRef } from 'react'
import type { Categoria } from '@/dominio/categorie.ts'
import { type DataIso, statoScadenza } from '@/dominio/date.ts'
import { DURATE, muovi } from '@/lib/movimento.ts'
import { Cartellino } from './Cartellino.tsx'
import { IconaProdotto } from './IconaProdotto.tsx'

interface Proprieta {
  nome: string
  marca: string
  formato: string
  categoria: Categoria
  icona?: Categoria | null
  scadenza: DataIso | null
  oggi: DataIso
  /** Falso se il cursore va subito in un campo. */
  fuoco?: boolean
}

/** In cima alla finestra: il prodotto sul suo pezzo di ripiano, con il cartellino che cambia mentre si scrive la data. */
export function Vetrina({ nome, marca, formato, categoria, icona = null, scadenza, oggi, fuoco = true }: Proprieta) {
  const costa = useRef<HTMLDivElement>(null)
  const prima = useRef(scadenza)
  useLayoutEffect(() => {
    if (prima.current === scadenza) return
    prima.current = scadenza
    const c = costa.current?.firstElementChild
    if (c && scadenza !== null) void muovi(c, [{ transform: 'perspective(200px) rotateX(-90deg)' }, { transform: 'none' }], DURATE.normale)
  }, [scadenza])
  const sotto = [marca, formato].filter(Boolean).join(', ')
  return (
    <div className="vetrina" data-stato={scadenza === null ? 'bene' : statoScadenza(scadenza, oggi)}>
      <div className="sopra">
        <span className="poggia" data-volo=""><IconaProdotto nome={nome} categoria={categoria} icona={icona} misura="ripiano" /></span>
        <div className="min-w-0 wrap-anywhere">
          <h2 tabIndex={-1} data-fuoco={fuoco ? '' : undefined} className="text-[1.375rem] outline-none">{nome || 'Nuovo prodotto'}</h2>
          {sotto && <p>{sotto}</p>}
        </div>
      </div>
      <div ref={costa} className="costa"><Cartellino scadenza={scadenza} oggi={oggi} esteso /></div>
    </div>
  )
}
