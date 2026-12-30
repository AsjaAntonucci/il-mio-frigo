import { type ReactNode, useEffect } from 'react'
import { Link } from 'react-router'

interface Proprieta {
  titolo: string
  stato?: string | undefined
  /** Vero se la riga di stato cambia da sola: chi non vede la sente leggere. */
  annuncia?: boolean
  /** Collegamento alla schermata da cui si viene. */
  indietro?: { a: string; testo: string }
  /** Ricerca e filtri. */
  children?: ReactNode
}

/** Prima cosa di ogni schermata: la fascia verde con titolo, una riga di stato e i controlli. */
export function Intestazione({ titolo, stato, annuncia = false, indietro, children }: Proprieta) {
  useEffect(() => { document.title = `${titolo} | Il mio frigo` }, [titolo])
  return (
    <header className="testa">
      {indietro && (
        <Link to={indietro.a} className="indietro">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5"><path d="m15 6-6 6 6 6" /></svg>
          {indietro.testo}
        </Link>
      )}
      <h1 className="text-[min(clamp(1.75rem,1.5rem+1.2vw,2.25rem),12vw)] wrap-anywhere">{titolo}</h1>
      {stato && <p role={annuncia ? 'status' : undefined}>{stato}</p>}
      {children && <div className="controlli">{children}</div>}
    </header>
  )
}
