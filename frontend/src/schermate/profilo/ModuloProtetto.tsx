import { type ReactElement, type ReactNode, type SubmitEventHandler, useEffectEvent, useLayoutEffect } from 'react'
import { Link } from 'react-router'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone, type ProprietaBottone } from '@/componenti/Bottone.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { useSenzaRete } from '@/dati/rete.ts'
import { useSessione } from '@/dati/sessione.tsx'
import type { Controllo } from '../accesso/useControllo.ts'

interface Proprieta {
  titolo: string
  inCorso: boolean
  /** Errore che non riguarda un campo solo. */
  errore?: string | undefined
  controllo: Controllo
  /** Il pulsante che invia. */
  pulsante: ReactElement<ProprietaBottone>
  onInvia: SubmitEventHandler<HTMLFormElement>
  children: ReactNode
}

/** Struttura delle pagine dove si riscrive la password. */
export function ModuloProtetto({ titolo, inCorso, errore, controllo: { riquadro, riprova, fallito: nonCaricato }, pulsante, onInvia, children }: Proprieta) {
  const { utente } = useSessione(), senzaRete = useSenzaRete()
  // Senza rete il controllo non può caricarsi, e la barra dice già perché: quando la rete torna ci riprova da solo.
  const fallito = nonCaricato && !senzaRete
  const tornata = useEffectEvent(() => { if (nonCaricato) riprova() })
  useLayoutEffect(() => { if (!senzaRete) tornata() }, [senzaRete])
  // Contenitore misurato, come in Profilo.
  return (
    <div className="@container flex flex-1 flex-col">
      <Intestazione titolo={titolo} indietro={{ a: '/profilo', testo: 'Profilo' }} />
      <form noValidate aria-busy={inCorso} className="flex flex-1 flex-col" onSubmit={(e) => { if (inCorso) e.preventDefault(); else onInvia(e) }}>
        <div className="grid max-w-colonna grid-cols-[minmax(0,1fr)] content-start gap-4.5 pb-5">
          {/* Per i gestori di password: così sanno di quale account è. */}
          <input type="email" autoComplete="username" value={utente?.email ?? ''} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
          {children}
          <div role="alert" className="font-semibold text-scaduto empty:hidden">
            {fallito ? 'Il controllo anti-bot non si è caricato. Controlla la rete o chi blocca la pubblicità, poi riprova.' : errore}
          </div>
          <div ref={riquadro} hidden={nonCaricato} />
        </div>
        <BarraAzioni>
          <Bottone tipo="annulla" asChild><Link to="/profilo">Annulla</Link></Bottone>
          {fallito
            // Senza preventDefault il pulsante, tornato "invia" durante il tocco, invierebbe il modulo.
            ? <Bottone tipo="conferma" onClick={(e) => { e.preventDefault(); riprova() }}>Riprova</Bottone>
            : pulsante}
        </BarraAzioni>
      </form>
    </div>
  )
}
