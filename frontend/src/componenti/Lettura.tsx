import type { ReactNode } from 'react'
import { ErroreDati, messaggioErrore } from '@/dati/errori.ts'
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

const ORA = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })
/** Si vede l'ultima lettura riuscita: lo si dice, con l'ora. */
export function NonAggiornato({ dati: { stato, aggiornatoIl, errore } }: { dati: Dati }) {
  return (
    <p role="status" className="mb-4 font-semibold empty:hidden">
      {stato === 'vecchio' && `Aggiornato alle ${ORA.format(aggiornatoIl)}. Non riesco ${errore instanceof ErroreDati && errore.tipo === 'rete' ? 'a collegarmi' : 'ad aggiornare'}.`}
    </p>
  )
}
