import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { NavigationType, useLocation, useNavigate, useNavigationType, useParams } from 'react-router'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Finestra, Passaggio, useFinestra } from '@/componenti/Finestra.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Quantita } from '@/componenti/Quantita.tsx'
import { Vetrina } from '@/componenti/Vetrina.tsx'
import { nomeDi, useArticoli } from '@/dati/articoli.ts'
import { useCatalogo } from '@/dati/catalogo.ts'
import { ErroreDati, messaggioErrore } from '@/dati/errori.ts'
import { annullaEsito, type Esito, registraEsito } from '@/dati/movimenti.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { useSessione } from '@/dati/sessione.tsx'
import type { Articolo } from '@/dominio/articolo.ts'
import { consiglioPer, NOMI_POSTI } from '@/dominio/categorie.ts'
import { type DataIso, dataEstesa, statoScadenza } from '@/dominio/date.ts'
import { indietroO } from '@/lib/indietro.ts'
import { DURATE, muovi } from '@/lib/movimento.ts'
import { useOggi } from '@/lib/useOggi.ts'
import { Modifica } from '../aggiungi/Modifica.tsx'

const PARTICIPI: Record<Esito, readonly [uno: string, tanti: string]> = { consumato: ['consumato', 'consumati'], buttato: ['buttato', 'buttati'] }
const APRO = 'Apro il frigo'

/** Il prodotto si apre sopra il frigo, che resta com'era. */
export function Dettaglio() {
  const { id, azione } = useParams()
  const { utente } = useSessione()
  const { articoli, stato, errore } = useArticoli()
  const oggi = useOggi(), avvisa = useMessaggio()
  const articolo = articoli.find((x) => x.id === id), chi = articolo?.creato_da ?? null
  // null: non si è potuto leggere, per esempio senza rete. Si richiede al ritorno della rete e riaprendo.
  const { data: nome } = useQuery({ queryKey: ['nome', chi], queryFn: () => nomeDi(chi), enabled: chi !== null && chi !== utente?.id, staleTime: (q) => (q.state.data == null ? 0 : Infinity) })

  const togli = async (a: Articolo, esito: Esito, quanti: number) => {
    const tutto = quanti >= a.quantita
    const sulRipiano = tutto && document.querySelector(`.merce [data-id="${CSS.escape(a.id)}"]`)
    // Consumato sale, buttato cade.
    if (sulRipiano) await muovi(sulRipiano, [{ transform: 'none', opacity: 1 }, { transform: esito === 'buttato' ? 'translateY(50px) rotate(8deg)' : 'translateY(-30px)', opacity: 0 }], DURATE.uscita, { fill: 'forwards' })
    // Il pulsante che aveva aperto la finestra sparisce: il fuoco non deve perdersi.
    if (tutto) document.querySelector('main')?.focus({ preventScroll: true })
    const fatto = registraEsito(a, esito, quanti)
    const ripristina = () => {
      // Se non era riuscito il prodotto è già al suo posto. Ripeterlo non aggiunge niente, quindi si può ritentare.
      void fatto.then(({ movimento }) => annullaEsito(movimento).catch((e: unknown) => { avvisa(`Non sono riuscito a rimettere ${a.nome}. ${messaggioErrore(e)}`, ripristina) }), () => undefined)
    }
    avvisa(`${a.nome}: ${quanti > 1 ? `${quanti} ${PARTICIPI[esito][1]}` : PARTICIPI[esito][0]}`, ripristina)
    await fatto.catch((e: unknown) => { avvisa(e instanceof ErroreDati && e.tipo === 'sparito' ? e.message : `${a.nome} è ancora nel frigo. ${messaggioErrore(e)}`) })
  }
  return (
    <FinestraProdotto
      id={id} articolo={articolo} oggi={oggi} inModifica={azione === 'modifica'} inArrivo={stato !== 'pronto' && !errore}
      aggiuntoDa={chi === null ? null : chi === utente?.id ? 'Te' : nome === undefined ? '…' : nome}
      onTogli={(a, esito, quanti) => { void togli(a, esito, quanti) }}
    />
  )
}

interface Proprieta {
  id: string | undefined
  articolo: Articolo | undefined
  oggi: DataIso
  inModifica?: boolean
  /** La lettura nuova non è ancora finita: se il prodotto non c'è può ancora arrivare. */
  inArrivo?: boolean
  /** null se non si sa. */
  aggiuntoDa?: string | null
  onTogli: (a: Articolo, esito: Esito, quanti: number) => void
}
export function FinestraProdotto({ id, articolo, oggi, inModifica = false, inArrivo = false, aggiuntoDa = null, onTogli }: Proprieta) {
  const vai = useNavigate(), { search } = useLocation(), azione = useNavigationType()
  const chiudi = () => { indietroO(vai, { pathname: '/', search }) }
  // Se un altro lo toglie mentre lo si modifica, la scheda resta: lo dirà il salvataggio.
  const [aperto, segna] = useState(articolo)
  if (articolo && articolo !== aperto) segna(articolo)
  const attesa = inArrivo && !articolo && !(aperto && inModifica)
  const sulRipiano = () => (azione === NavigationType.Push && id ? document.querySelector(`.merce [data-id="${CSS.escape(id)}"] svg`) : null)
  return (
    <Finestra titolo={inModifica && aperto ? `Modifica ${aperto.nome}` : articolo?.nome ?? (attesa ? APRO : 'Prodotto non trovato')} onChiudi={chiudi} da={sulRipiano}>
      <Passaggio key={`${inModifica} ${attesa}`}>
        {aperto && inModifica ? <Modifica articolo={aperto} /> : (
          articolo
            ? <Dati articolo={articolo} oggi={oggi} aggiuntoDa={aggiuntoDa} onTogli={onTogli} onModifica={() => { void vai({ pathname: `/prodotto/${encodeURIComponent(articolo.id)}/modifica`, search }, { replace: true }) }} />
            : <NonTrovato attesa={attesa} />
        )}
      </Passaggio>
    </Finestra>
  )
}

function Dati({ articolo: a, oggi, aggiuntoDa, onTogli, onModifica }: { articolo: Articolo; onModifica: () => void } & Pick<Proprieta, 'oggi' | 'aggiuntoDa' | 'onTogli'>) {
  const { chiudi } = useFinestra()
  const { base } = useCatalogo().di(a.categoria)
  const [scelti, scegli] = useState(1)
  // Un altro può averne tolti intanto.
  const quanti = Math.min(scelti, a.quantita)
  const fatto = useRef(false)
  // Prima si chiude la finestra, poi si vede il prodotto uscire dal ripiano. Un doppio tocco conta una volta.
  const togli = async (esito: Esito) => {
    if (fatto.current) return
    fatto.current = true
    await chiudi()
    onTogli(a, esito, quanti)
  }
  return (
    <>
      <Vetrina nome={a.nome} marca={a.marca} formato={a.formato} categoria={a.categoria} icona={a.icona} scadenza={a.scadenza} oggi={oggi} />
      <div className="corpo">
        <dl className="dati">
          <dt>Scadenza</dt><dd>{dataEstesa(a.scadenza)}{a.stimata && ', stimata'}</dd>
          <dt>Quantità</dt><dd>{a.quantita}</dd>
          <dt>Dove</dt><dd>{NOMI_POSTI[a.posto]}</dd>
          {aggiuntoDa && <><dt>Aggiunto da</dt><dd>{aggiuntoDa}</dd></>}
        </dl>
        {a.descrizione && <p className="wrap-anywhere">{a.descrizione}</p>}
        <p>{consiglioPer(base, statoScadenza(a.scadenza, oggi) === 'scaduto')}</p>
        {a.quantita > 1 && <Quantita etichetta="Quanti ne togli" valore={quanti} min={1} max={a.quantita} onCambia={scegli} />}
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" onClick={() => { void chiudi() }}>Chiudi</Bottone>
        <Bottone tipo="elimina" rete onClick={() => { void togli('buttato') }}>Buttato</Bottone>
        <Bottone tipo="modifica" rete onClick={onModifica}>Modifica</Bottone>
        <Bottone tipo="conferma" rete onClick={() => { void togli('consumato') }}>Consumato</Bottone>
      </BarraAzioni>
    </>
  )
}

function NonTrovato({ attesa }: { attesa: boolean }) {
  const { chiudi } = useFinestra(), senzaRete = useSenzaRete()
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">{attesa ? APRO : 'Prodotto non trovato'}</h2>
        {attesa ? <p role="status">Un momento.</p> : <p>{senzaRete ? 'Non è tra i prodotti salvati su questo dispositivo.' : 'Forse è stato tolto dal frigo.'}</p>}
      </div>
      <BarraAzioni><Bottone tipo="neutro" onClick={() => { void chiudi() }}>Chiudi</Bottone></BarraAzioni>
    </>
  )
}
