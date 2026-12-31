import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'
import { Link, NavigationType, useLocation, useNavigationType } from 'react-router'
import { SEZIONI, type Sezione, sezioneDi } from './sezioni.tsx'
import { VersioneNuova } from './VersioneNuova.tsx'

/** Menu e contenuto. Nei moduli, su telefono, il menu lascia il posto alla barra delle azioni. */
export function Guscio({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const azione = useNavigationType()
  const contenuto = useRef<HTMLElement>(null)
  // Le finestre hanno un indirizzo loro, ma la schermata sotto resta quella.
  const schermata = pathname.startsWith('/prodotto/') ? '/' : pathname.startsWith('/aggiungi/') ? '/aggiungi' : pathname
  const precedente = useRef(schermata)
  const attiva = sezioneDi(pathname)

  useEffect(() => {
    if (precedente.current === schermata) return
    precedente.current = schermata
    // Tornando indietro la posizione la rimette il browser.
    if (azione !== NavigationType.Pop) window.scrollTo(0, 0)
    contenuto.current?.focus({ preventScroll: true })
  }, [schermata, azione])

  return (
    <div className="guscio flex min-h-dvh flex-col md:grid md:grid-cols-[12.5rem_minmax(0,1fr)]">
      <Menu attiva={attiva} />
      <main
        ref={contenuto}
        tabIndex={-1}
        className="flex min-w-0 flex-1 flex-col px-4 pb-[calc(var(--sotto)+2.25rem)] outline-none has-[[data-barra]]:pb-(--sotto) md:px-8"
      >
        <VersioneNuova />
        {children}
      </main>
    </div>
  )
}

function Menu({ attiva }: { attiva: Sezione | undefined }) {
  const i = attiva ? SEZIONI.indexOf(attiva) : -1
  return (
    <nav aria-label="Sezioni" className="menu">
      <ul>
        <li aria-hidden="true" className="segno" data-segno={!attiva ? 'no' : attiva.percorso === '/aggiungi' ? 'aggiungi' : 'si'} style={{ '--i': Math.max(i, 0) } as CSSProperties} />
        {SEZIONI.map((s) => {
          const disegno = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{s.disegno}</svg>
          const piu = s.percorso === '/aggiungi'
          return (
            <li key={s.percorso} className={piu ? 'piu' : undefined}>
              <Link to={s.percorso} aria-current={s === attiva ? 'page' : undefined}>
                {piu ? <span>{disegno}</span> : disegno}
                {s.nome}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
