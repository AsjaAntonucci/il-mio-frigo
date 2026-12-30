import { useEffect, useEffectEvent, useState } from 'react'
import { Avanzamento } from '@/componenti/Avanzamento.tsx'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { cercaProdotto, type Passo, type Ricerca as Esito } from '@/dati/cerca.ts'
import { vociRicerca } from '@/dominio/avanzamento.ts'

interface Proprieta { codice: string; onFine: (esito: Esito) => void; onMano: () => void; onAnnulla: () => void }

/** Cerca il codice e dice che cosa sta succedendo. */
export function Ricerca({ codice, onFine, onMano, onAnnulla }: Proprieta) {
  const [giro, riprova] = useState(0)
  const [passo, segnaPasso] = useState<Passo | null>(null)
  const [esito, segnaEsito] = useState<Esito | null>(null)
  const fine = useEffectEvent((r: Esito) => { if (r.esito === 'non_raggiungibile') segnaEsito(r); else onFine(r) })
  useEffect(() => {
    let vivo = true
    void cercaProdotto(codice, { onPasso: (p) => { if (vivo) segnaPasso(p) } }).then((r) => { if (vivo) fine(r) })
    return () => { vivo = false }
  }, [codice, giro])
  const fermo = esito !== null
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">{fermo ? 'Ricerca interrotta' : 'Cerco il prodotto'}</h2>
        <Avanzamento voci={vociRicerca(codice, passo ?? 'catalogo', esito)} />
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={onAnnulla}>Annulla</Bottone>
        {fermo && <Bottone tipo="modifica" onClick={onMano}>Scrivi a mano</Bottone>}
        {fermo && <Bottone tipo="conferma" onClick={() => { segnaEsito(null); segnaPasso(null); riprova((n) => n + 1) }}>Riprova</Bottone>}
      </BarraAzioni>
    </>
  )
}
