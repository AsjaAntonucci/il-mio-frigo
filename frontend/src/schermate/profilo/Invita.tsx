import { useQuery } from '@tanstack/react-query'
import { type ReactElement, useRef, useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { CodiceQr } from '@/componenti/CodiceQr.tsx'
import { Finestra, Passaggio, useFinestra } from '@/componenti/Finestra.tsx'
import { Legame } from '@/componenti/Legame.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { creaInvito, type Frigorifero, linkInvito, PERSONE_MASSIME, useFrigorifero } from '@/dati/frigorifero.ts'

const TITOLO = 'text-[1.375rem] outline-none wrap-anywhere'

export function Invita({ frigo, onChiudi }: { frigo: Frigorifero; onChiudi: () => void }) {
  return <Finestra titolo="Invita una persona" onChiudi={onChiudi}><Contenuto allApertura={frigo} /></Finestra>
}

function Contenuto({ allApertura }: { allApertura: Frigorifero }) {
  const { chiudi } = useFinestra()
  // Più spesso del solito: chi ha mostrato il codice aspetta di vedere l'altra persona entrare.
  const persone = (useFrigorifero(4000).frigo ?? allApertura).persone
  const [giro, segnaGiro] = useState(0)
  const [partenza, riparti] = useState(() => new Set(allApertura.persone.map((p) => p.id)))
  const [arrivata, segnaArrivata] = useState<string>()
  const nuova = persone.findLast((p) => !partenza.has(p.id))
  // Si tiene a mente: anche se chi è entrato esce subito, quel codice resta usato.
  if (nuova && arrivata === undefined) segnaArrivata(nuova.nome)
  const neutro = <Bottone tipo="neutro" onClick={() => { void chiudi() }}>Chiudi</Bottone>
  const ancora = () => { riparti(new Set(persone.map((p) => p.id))); segnaArrivata(undefined); segnaGiro(giro + 1) }
  return (
    <Passaggio key={arrivata === undefined ? giro : 'arrivo'}>
      {arrivata === undefined ? <DaMandare giro={giro} neutro={neutro} /> : (
        <>
          <div className="corpo">
            <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>Ora c'è anche {arrivata}</h2>
            <p>Quel codice non vale più: ne serve uno per persona.</p>
          </div>
          <BarraAzioni>
            {neutro}
            {persone.length < PERSONE_MASSIME && <Bottone tipo="conferma" rete onClick={ancora}>Invita un'altra persona</Bottone>}
          </BarraAzioni>
        </>
      )}
    </Passaggio>
  )
}

function DaMandare({ giro, neutro }: { giro: number; neutro: ReactElement }) {
  // Creare un invito scrive sul server: uno per apertura, mai rifatto da solo.
  const { data, error, refetch } = useQuery({ queryKey: ['nuovo-invito', giro], queryFn: creaInvito, gcTime: 0, staleTime: Infinity, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false })
  const [esito, segna] = useState<{ tipo: 'copiato' | 'a-mano'; volta: number }>()
  const occupato = useRef(false)
  const url = data && linkInvito(data.codice)
  const condivide = typeof navigator.share === 'function'

  const unaVolta = async (azione: () => Promise<void>) => {
    if (occupato.current) return
    occupato.current = true
    try { await azione() } finally { occupato.current = false }
  }
  const nota = (tipo: 'copiato' | 'a-mano') => { segna((prima) => ({ tipo, volta: (prima?.volta ?? 0) + 1 })) }
  const copia = (testo: string) => unaVolta(async () => {
    try {
      await navigator.clipboard.writeText(testo)
      nota('copiato')
    } catch { nota('a-mano') }
  })
  const condividi = (indirizzo: string) => unaVolta(async () => {
    try {
      await navigator.share({ title: 'Il mio frigo', text: "Entra nel mio frigo. L'invito vale 24 ore.", url: indirizzo })
    } catch (e) {
      // Chi chiude il foglio di condivisione non ha sbagliato niente.
      if (!(e instanceof DOMException && e.name === 'AbortError')) nota('a-mano')
    }
  })

  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>Invita una persona</h2>
        <p>Falle inquadrare questo codice con la fotocamera, oppure mandale il link. Vale 24 ore e per una persona sola.</p>
        {!url && !error && <p role="status">Preparo l'invito.</p>}
        {error && <p role="alert" className="font-semibold text-scaduto">{messaggioErrore(error)}</p>}
        {url && (
          <>
            <CodiceQr testo={url} nome="Codice QR dell'invito" />
            {condivide && <div className="text-center"><Legame onClick={() => { void copia(url) }}>Copia il link</Legame></div>}
            {/* Il messaggio dell'app resterebbe dietro la finestra. La chiave nuova lo fa rileggere a ogni copia. */}
            <p role="status" className="empty:sr-only">{esito?.tipo === 'copiato' && <span key={esito.volta}>Link copiato.</span>}</p>
            <p role="alert" className="font-semibold text-scaduto empty:sr-only">{esito?.tipo === 'a-mano' && <span key={esito.volta}>Non riesco a copiarlo. Selezionalo e copialo a mano.</span>}</p>
            {esito?.tipo === 'a-mano' && <Campo etichetta="Link dell'invito" readOnly value={url} onFocus={(e) => { e.target.select() }} />}
          </>
        )}
      </div>
      <BarraAzioni>
        {neutro}
        {error && <Bottone tipo="conferma" onClick={() => { void refetch({ cancelRefetch: false }) }}>Riprova</Bottone>}
        {url && <Bottone tipo="conferma" onClick={() => { void (condivide ? condividi(url) : copia(url)) }}>{condivide ? 'Condividi' : 'Copia link'}</Bottone>}
      </BarraAzioni>
    </>
  )
}
