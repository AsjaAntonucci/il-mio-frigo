import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { Finestra, Passaggio, useFinestra } from '@/componenti/Finestra.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { type GuastoLettore, Lettore, type Torcia } from '@/componenti/Lettore.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import { cancellaBozza, leggiBozza, salvaBozza } from '@/dati/bozza.ts'
import type { Ricerca as Esito } from '@/dati/cerca.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { useSessione } from '@/dati/sessione.tsx'
import { type Bozza, nuovaBozza } from '@/dominio/bozza.ts'
import { normalizzaCodice } from '@/dominio/codice.ts'
import { indietroO } from '@/lib/indietro.ts'
import { Fatto } from './Fatto.tsx'
import { Ricerca } from './Ricerca.tsx'
import { type Salvato, Scheda } from './Scheda.tsx'

/** Una finestra sola per tutto il giro: ricerca, scheda, fatto. L'indirizzo dice a che punto si è. */
export function Aggiungi() {
  const { passo, codice: scritto } = useParams(), vai = useNavigate()
  // Finché si resta in Aggiungi. Ricaricando la pagina si ricomincia.
  const [fatti, segna] = useState<readonly Salvato[]>([])
  const codice = normalizzaCodice(scritto ?? '')
  const esiste = passo === undefined || passo === 'mano' || (passo === 'fatto' && fatti.length > 0) || (passo === 'codice' && codice !== null)
  if (!esiste) return <Navigate to="/aggiungi" replace />

  const salvato = (a: Salvato) => {
    segna((prima) => [...prima.filter((x) => x.id !== a.id), a])
    // Al posto della scheda: Indietro non riapre un prodotto già salvato.
    void vai('/aggiungi/fatto', { replace: true })
  }
  return (
    <>
      <Pagina attiva={passo === undefined} />
      {passo !== undefined && (
        <Finestra titolo="Aggiungi un prodotto" onChiudi={() => { indietroO(vai, '/aggiungi') }}>
          {passo === 'fatto' ? <Passaggio key={`fatto-${fatti.at(-1)?.id}`}><Finito fatti={fatti} /></Passaggio> : <Compila key={codice ?? 'mano'} codice={passo === 'codice' ? codice : null} onSalvato={salvato} />}
        </Finestra>
      )}
    </>
  )
}

function Finito({ fatti }: { fatti: readonly Salvato[] }) {
  const { chiudi } = useFinestra(), vai = useNavigate()
  return (
    <Fatto
      fatti={fatti}
      onScansiona={() => { void chiudi() }}
      onMano={() => { void vai('/aggiungi/mano', { replace: true }) }}
      onFrigo={() => { void chiudi(() => { void vai('/', { replace: true, state: { nuovi: fatti.map((a) => a.id) } }) }) }}
    />
  )
}

const ANNUNCIO = (r: Esito) => (r.esito === 'trovato' ? `Prodotto trovato: ${r.prodotto.nome}` : 'Prodotto non trovato')

function Compila({ codice, onSalvato }: { codice: string | null; onSalvato: (a: Salvato) => void }) {
  const { chiudi } = useFinestra(), { utente } = useSessione(), avvisa = useMessaggio()
  const aperta = useRef(true)
  useEffect(() => { aperta.current = true; return () => { aperta.current = false } }, [])
  const [scheda, apri] = useState<{ bozza: Bozza; origine: 'codice' | 'mano' } | null>(() => {
    const ripresa = leggiBozza(codice, utente?.id ?? '')
    if (codice === null) return { bozza: ripresa ?? nuovaBozza(null), origine: 'mano' }
    return ripresa && { bozza: ripresa, origine: 'codice' }
  })
  const [annuncio, annuncia] = useState('')
  const annulla = () => { cancellaBozza(); void chiudi() }
  const salvato = (a: Salvato) => {
    // Con il suo id: unendola a un prodotto che c'era già, quello salvato è l'altro.
    if (scheda) cancellaBozza(scheda.bozza.id)
    if (aperta.current) { onSalvato(a); return }
    // Chi intanto è uscito non va riportato qui: basta dirglielo.
    avvisa(`${a.nome}: nel frigo`)
  }
  return (
    <>
      <p role="status" className="sr-only">{annuncio}</p>
      {scheda ? (
        <Passaggio key={scheda.bozza.id}>
          <Scheda {...scheda} onBozza={(b) => { if (utente) salvaBozza(b, utente.id) }} onSalvato={salvato} onAnnulla={annulla} {...(scheda.origine === 'codice' && { onRipeti: annulla })} />
        </Passaggio>
      ) : codice !== null && (
        <Passaggio key="ricerca">
          <Ricerca
            codice={codice}
            onFine={(r) => { annuncia(ANNUNCIO(r)); apri({ bozza: nuovaBozza(codice, r.esito === 'trovato' ? r.prodotto : undefined), origine: 'codice' }) }}
            onMano={() => { apri({ bozza: nuovaBozza(codice), origine: 'mano' }) }}
            onAnnulla={annulla}
          />
        </Passaggio>
      )}
    </>
  )
}

/** Il tempo di vedere la cornice che si stringe. */
const PAUSA_LETTO = 350
/** Dopo questo tempo senza leggere niente si propone di scrivere il numero. */
const ATTESA = 15_000

const GUASTI: Record<GuastoLettore, { titolo: string; testo: string; riprova: boolean }> = {
  negata: { titolo: 'La fotocamera è bloccata', testo: "Per leggere i codici serve il permesso: aprilo dalle impostazioni del sito, accanto all'indirizzo, poi riprova. Oppure scrivi il numero sotto le barre.", riprova: true },
  assente: { titolo: "Qui non c'è una fotocamera", testo: 'Scrivi il numero che trovi sotto le barre.', riprova: false },
  occupata: { titolo: 'La fotocamera non risponde', testo: "Forse la sta usando un'altra app: chiudila, poi riprova. Oppure scrivi il numero sotto le barre.", riprova: true },
  lettore: { titolo: 'Il lettore non si è caricato', testo: 'Controlla la connessione, poi riprova. Oppure scrivi il numero sotto le barre.', riprova: true },
}

/** La schermata sotto la finestra. Senza rete la fotocamera non c'è, quindi si spegne; quando torna si ricomincia. */
function Pagina({ attiva }: { attiva: boolean }) {
  // Sta qui perché le cifre già scritte si ritrovino.
  const [numero, scrivi] = useState('')
  if (!useSenzaRete()) return <Inquadra attiva={attiva} numero={numero} onNumero={scrivi} />
  return <><Intestazione titolo="Aggiungi" /><Stato tipo="senza-rete" titolo="Senza rete non puoi aggiungere" testo="Appena torna la rete si accende la fotocamera." /></>
}

interface Cifre { numero: string; onNumero: (cifre: string) => void }
/** "attiva": senza finestre sopra. */
function Inquadra({ attiva, numero, onNumero }: { attiva: boolean } & Cifre) {
  const vai = useNavigate()
  const [guasto, segnaGuasto] = useState<GuastoLettore | null>(null)
  const [pronta, segnaPronta] = useState(false)
  const [torcia, segnaTorcia] = useState<Torcia | null>(null), [accesa, accendi] = useState(false)
  const [letto, segnaLetto] = useState<string | null>(null), [giaUno, segnaGiaUno] = useState(false)
  const [lento, segnaLento] = useState(numero !== '')

  const cerca = useCallback((codice: string) => {
    segnaLetto(null)
    segnaLento(false)
    segnaGiaUno(true)
    void vai(`/aggiungi/codice/${codice}`)
  }, [vai])
  useEffect(() => {
    if (letto === null) return
    const t = setTimeout(() => { cerca(letto) }, PAUSA_LETTO)
    return () => { clearTimeout(t) }
  }, [letto, cerca])
  useEffect(() => {
    if (!pronta || !attiva || letto !== null) return
    const t = setTimeout(() => { segnaLento(true) }, ATTESA)
    return () => { clearTimeout(t) }
  }, [pronta, attiva, letto])

  const aMano = <Bottone tipo="modifica" asChild><Link to="/aggiungi/mano" onClick={() => { segnaLetto(null) }}>Scrivi a mano</Link></Bottone>
  if (guasto) {
    const { titolo, testo, riprova } = GUASTI[guasto]
    return (
      <>
        <Intestazione titolo="Aggiungi" />
        <div role="alert" className="grid max-w-110 gap-1.5 pb-5">
          <h2 className="text-[1.375rem]">{titolo}</h2>
          <p>{testo}</p>
        </div>
        <Numero numero={numero} onNumero={onNumero} onCerca={cerca} />
        <BarraAzioni>{aMano}{riprova && <Bottone tipo="conferma" onClick={() => { segnaGuasto(null) }}>Riprova</Bottone>}</BarraAzioni>
      </>
    )
  }
  const stato = !pronta ? 'Accendo la fotocamera' : letto ? 'Codice letto' : lento ? 'Non si legge? Scrivi il numero sotto le barre.' : giaUno ? 'Inquadra il prossimo codice a barre' : 'Inquadra il codice a barre'
  return (
    <section className="scena" aria-label="Fotocamera" data-letto={letto ? '' : undefined}>
      <Intestazione titolo="Aggiungi" stato={stato} annuncia />
      <Lettore
        attivo={attiva && letto === null}
        onPronta={(t) => { segnaPronta(true); segnaTorcia(() => t); accendi(false) }}
        onErrore={(e) => { segnaPronta(false); segnaTorcia(null); segnaGuasto(e) }}
        onCodice={(codice) => {
          segnaLetto(codice)
          // Prima di un tocco Chrome non lo permette e lo scrive nella console.
          if ('vibrate' in navigator && navigator.userActivation.hasBeenActive) navigator.vibrate(40)
        }}
      />
      {lento && <Numero numero={numero} onNumero={onNumero} onCerca={cerca} />}
      <BarraAzioni>
        {torcia && <Bottone tipo="neutro" aria-pressed={accesa} onClick={() => { torcia(!accesa).then(() => { accendi(!accesa) }, () => { segnaTorcia(null) }) }}>Torcia</Bottone>}
        {aMano}
      </BarraAzioni>
    </section>
  )
}

function Numero({ numero, onNumero, onCerca }: Cifre & { onCerca: (codice: string) => void }) {
  const [errore, segnala] = useState<string>()
  const cerca = () => {
    const codice = normalizzaCodice(numero)
    if (codice === null) segnala(numero.trim() ? 'Questo numero non torna. Ricontrolla le cifre.' : 'Scrivi le cifre sotto le barre.')
    else { onNumero(''); onCerca(codice) }
  }
  return (
    <form noValidate className="grid max-w-110 justify-items-start gap-3 pb-6 *:first:w-full" onSubmit={(e) => { e.preventDefault(); cerca() }}>
      <Campo etichetta="Numero sotto le barre" inputMode="numeric" autoComplete="off" maxLength={20} value={numero} errore={errore} onChange={(e) => { onNumero(e.target.value); segnala(undefined) }} />
      <Bottone tipo="conferma" type="submit">Cerca</Bottone>
    </form>
  )
}
