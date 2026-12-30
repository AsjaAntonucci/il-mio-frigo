import { useState } from 'react'
import { nomeMese } from '@/dominio/date.ts'
import type { Mese } from '@/dominio/sprechi.ts'

const frase = (m: Mese) => `${nomeMese(m.mese)}: ${m.buttati} ${m.buttati === 1 ? 'buttato' : 'buttati'}, ${m.consumati} ${m.consumati === 1 ? 'consumato' : 'consumati'}`

/** Una colonna per mese, alta quanto ciò che si è buttato. Toccandola si leggono i numeri del mese. */
export function Grafico({ mesi }: { mesi: readonly Mese[] }) {
  const [scelto, scegli] = useState<string>()
  const attuale = mesi.find((m) => m.mese === scelto) ?? mesi.at(-1)
  const massimo = Math.max(1, ...mesi.map((m) => m.buttati))
  return (
    <div className="grafico">
      <p role="status" className="font-semibold">{attuale && frase(attuale)}</p>
      <div className="colonne">
        {mesi.map((m) => (
          <button key={m.mese} type="button" aria-pressed={m === attuale} onClick={() => { scegli(m.mese) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') scegli(m.mese) }}>
            <span aria-hidden="true">{m.buttati}</span>
            <i style={{ height: `${m.buttati / massimo * 7.75}rem` }} />
            <small aria-hidden="true">{nomeMese(m.mese).slice(0, 3).toLowerCase()}</small>
            <span className="sr-only">{frase(m)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
