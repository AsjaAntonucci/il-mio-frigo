import { type ReactNode, useEffect, useState } from 'react'
import { ErroreDati, messaggioErrore } from '@/dati/errori.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { momento } from '@/dominio/date.ts'
import { useOggi } from '@/lib/useOggi.ts'
import { SOLO_GUARDARE } from './BarraAzioni.tsx'
import { Bottone } from './Bottone.tsx'
import { Intestazione } from './Intestazione.tsx'
import { Stato } from './Stato.tsx'

interface Dati { stato: 'attesa' | 'errore' | 'pronto' | 'vecchio'; aggiornatoIl: number; errore: Error | null; riprova: () => void }

/** Finché i dati non ci sono: l'attesa, oppure che cosa non va e "Riprova". Poi il contenuto. */
export function Lettura({ dati, titolo, attesa, guasto, children }: { dati: Dati; titolo: string; attesa: string; guasto: string; children: ReactNode }) {
  if (dati.stato === 'attesa') return <><Intestazione titolo={titolo} /><Stato tipo="caricamento" titolo={attesa} testo="Un momento." /></>
  if (dati.stato === 'errore') {
    return (
      <>
        <Intestazione titolo={titolo} />
        <Stato tipo="errore" titolo={guasto} testo={messaggioErrore(dati.errore)} azione={<Bottone tipo="conferma" onClick={dati.riprova}>Riprova</Bottone>} />
      </>
    )
  }
  return children
}

/** Aprendo l'app i dati nuovi di solito arrivano subito: prima di dirlo si aspetta un po'. */
const PAZIENZA = 2000
function useTarda(attesa: boolean): boolean {
  const [tarda, segna] = useState(false)
  useEffect(() => {
    if (!attesa) return
    const timer = setTimeout(() => { segna(true) }, PAZIENZA)
    return () => { clearTimeout(timer); segna(false) }
  }, [attesa])
  return attesa && tarda
}

/** Si vede l'ultima lettura riuscita: lo si dice, con l'ora e il perché. Con un id ci si collegano i comandi spenti. */
export function NonAggiornato({ id, dati: { stato, aggiornatoIl, errore } }: { id?: string; dati: Dati }) {
  const senzaRete = useSenzaRete(), vecchio = stato === 'vecchio', oggi = useOggi()
  const tarda = useTarda(vecchio && !senzaRete && !errore)
  const quando = `Aggiornato ${momento(aggiornatoIl, oggi)}`
  return (
    <p id={id} role="status" className="mb-4 font-semibold empty:hidden">
      {vecchio && (
        senzaRete ? `${SOLO_GUARDARE} ${quando}.`
          : errore ? `${quando}. Non riesco ${errore instanceof ErroreDati && errore.tipo === 'rete' ? 'a collegarmi' : 'ad aggiornare'}.`
            : tarda && `${quando}. Cerco le novità.`
      )}
    </p>
  )
}
