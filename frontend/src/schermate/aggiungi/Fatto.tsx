import { useMemo, useRef } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Cartellino } from '@/componenti/Cartellino.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { useRiordino } from '@/componenti/riordina.ts'
import type { Posto } from '@/dominio/categorie.ts'
import { useOggi } from '@/lib/useOggi.ts'
import type { Salvato } from './Scheda.tsx'

const MESSO: Record<Posto, string> = { frigo: 'nel frigo', freezer: 'nel freezer', dispensa: 'in dispensa' }

/** Prodotto salvato: da qui se ne aggiunge un altro o si torna al frigo. */
export function Fatto({ fatti, onScansiona, onMano, onFrigo }: { fatti: readonly Salvato[]; onScansiona: () => void; onMano: () => void; onFrigo: () => void }) {
  const oggi = useOggi(), riquadro = useRef<HTMLDivElement>(null)
  const ultimo = fatti.at(-1), id = ultimo?.id
  const nuovi = useMemo(() => (id === undefined ? [] : [id]), [id])
  useRiordino(riquadro, fatti, nuovi)
  if (!ultimo) return null
  return (
    <>
      <div ref={riquadro} className="ripiano" data-stato="bene">
        <ul className="merce">
          {fatti.slice(-3).map((a) => (
            <li key={a.id} data-id={a.id}>
              <span className="poggia"><IconaProdotto nome={a.nome} categoria={a.categoria} icona={a.icona} misura="ripiano" /></span>
              <span className="costa"><Cartellino scadenza={a.scadenza} oggi={oggi} /></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none wrap-anywhere">{ultimo.nome}: {MESSO[ultimo.posto]}</h2>
        {fatti.length > 1 && <p>{fatti.length} prodotti aggiunti adesso.</p>}
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" onClick={onFrigo}>Torna al frigo</Bottone>
        <Bottone tipo="neutro" onClick={onMano}>Scrivi a mano</Bottone>
        <Bottone tipo="conferma" onClick={onScansiona}>Scansiona un altro</Bottone>
      </BarraAzioni>
    </>
  )
}
