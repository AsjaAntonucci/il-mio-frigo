import { type ReactNode, type SubmitEventHandler, useEffect, useLayoutEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Scelta } from '@/componenti/Filtri.tsx'
import { DURATE, muovi } from '@/lib/movimento.ts'
import type { Controllo } from './useControllo.ts'

const VOCI = [{ valore: '/accedi', nome: 'Accedi' }, { valore: '/iscriviti', nome: 'Crea account' }] as const
type Pagina = (typeof VOCI)[number]['valore']

interface Proprieta {
  titolo: string
  stato?: string
  /** Mostra la scelta tra accesso e iscrizione, con questa pagina selezionata. */
  scelta?: Pagina
  azione: string
  inCorso: boolean
  /** Errore che non riguarda un campo solo. */
  errore?: string | undefined
  controllo?: Controllo
  onInvia: SubmitEventHandler<HTMLFormElement>
  children: ReactNode
  /** Collegamenti sotto il pulsante. */
  sotto?: ReactNode
}

const SENZA_CONTROLLO = { riquadro: undefined, riprova: undefined, fallito: false }

/** Il foglio attaccato alla porta: titolo e ciò che c'è scritto sotto. */
export function Foglio({ titolo, children }: { titolo: string; children: ReactNode }) {
  const h1 = useRef<HTMLHeadingElement>(null)
  useEffect(() => { document.title = `${titolo} | Il mio frigo` }, [titolo])
  useLayoutEffect(() => {
    const foglio = h1.current?.parentElement
    // Ultima altezza del foglio: la copia della porta che si apre lo fa alto uguale.
    return () => { if (foglio) document.documentElement.style.setProperty('--foglio', `${foglio.offsetHeight}px`) }
  }, [])
  return <><h1 ref={h1} className="text-[min(2rem,11cqi)] wrap-anywhere max-[22.4rem]:text-[min(1.75rem,11cqi)]">{titolo}</h1>{children}</>
}

/** La 3.1 sta in v3/ e legge ancora i suoi prodotti da questo dispositivo. */
const Vecchia = () => <a href={`${import.meta.env.BASE_URL}v3/`} className="inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-3">Apri la versione 3.1</a>

/** Struttura unica di accesso, iscrizione e recupero. */
export function ModuloAccesso({ titolo, stato, scelta, azione, inCorso, errore, controllo, onInvia, children, sotto }: Proprieta) {
  const { riquadro, riprova, fallito: bloccato } = controllo ?? SENZA_CONTROLLO
  // Senza la chiave anti-bot il server non fa entrare nessuno: inutile chiedere email e password.
  if (controllo && !import.meta.env.VITE_TURNSTILE_CHIAVE) {
    return <Foglio titolo={titolo}><p>Gli account non sono ancora attivi: la versione nuova sta per arrivare. Intanto puoi usare la 3.1.</p><Vecchia /></Foglio>
  }
  return (
    <Foglio titolo={titolo}>
      {scelta && <SceltaAccesso pagina={scelta} />}
      {stato && <p>{stato}</p>}
      <form noValidate aria-busy={inCorso} onSubmit={(e) => { if (inCorso) e.preventDefault(); else onInvia(e) }} className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
        {children}
        <div role="alert" className="font-semibold text-scaduto empty:hidden">
          {bloccato ? 'Il controllo anti-bot non si è caricato. Controlla la rete o chi blocca la pubblicità, poi riprova.' : errore}
        </div>
        {bloccato
          ? <Bottone key="riprova" tipo="conferma" onClick={riprova}>Riprova</Bottone>
          : <Bottone key="invia" tipo="conferma" type="submit">{inCorso ? 'Un momento…' : azione}</Bottone>}
        {/* Di solito è vuoto e non si vede: sta sotto, così non lascia un buco sopra il pulsante. */}
        {riquadro && <div ref={riquadro} hidden={bloccato} />}
      </form>
      {sotto}
      {scelta && localStorage.getItem('frigo-v1') !== null && <div><p>I prodotti della versione 3.1 sono ancora su questo dispositivo.</p><Vecchia /></div>}
    </Foglio>
  )
}

/** Cambia pagina e tiene il fuoco: con le frecce si passa avanti e indietro. */
function SceltaAccesso({ pagina }: { pagina: Pagina }) {
  const vai = useNavigate()
  const { state } = useLocation() as { state: { scelta?: boolean } | null }
  const box = useRef<HTMLDivElement>(null)
  const arrivato = state?.scelta === true
  useEffect(() => {
    const segno = arrivato ? box.current?.querySelector('.scelta') : null
    if (!segno) return
    segno.querySelector<HTMLInputElement>(':checked')?.focus()
    void muovi(segno, [{ transform: `translateX(${pagina === '/accedi' ? 100 : 0}%)` }, { transform: `translateX(${pagina === '/accedi' ? 0 : 100}%)` }], DURATE.normale, { pseudoElement: '::before' })
  }, [arrivato, pagina])
  return <div ref={box}><Scelta legenda="Hai già un account?" voci={VOCI} scelta={pagina} onCambia={(a) => { void vai(a, { replace: true, state: { ...state, scelta: true } }) }} /></div>
}

export function Collegamento({ a, children }: { a: string; children: ReactNode }) {
  return <Link to={a} className="inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-3">{children}</Link>
}
