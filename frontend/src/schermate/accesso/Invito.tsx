import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Scelta } from '@/componenti/Filtri.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { type Anteprima, entraNelFrigo, guardaInvito, PERSONE_MASSIME } from '@/dati/frigorifero.ts'
import { dimenticaInvito, ricordaInvito } from '@/dati/invito.ts'
import { type Utente, useSessione } from '@/dati/sessione.tsx'
import { Collegamento, Foglio } from './ModuloAccesso.tsx'

const TROPPI = 'Insieme sarebbero troppi: al massimo 1000 prodotti, 300 voci di spesa e 200 categorie. Togli qualcosa dal tuo frigo'
const VOCI = [{ valore: 'porta', nome: 'Porta con me' }, { valore: 'elimina', nome: 'Elimina' }] as const

export function Invito() {
  const { codice = '' } = useParams()
  return <Pagina key={codice} codice={codice} />
}

function Pagina({ codice }: { codice: string }) {
  const sessione = useSessione()
  if (sessione.stato === 'attesa') return <Attesa />
  const { utente } = sessione
  return utente ? <Dentro key={utente.id} codice={codice} utente={utente} /> : <Fuori codice={codice} />
}

const Attesa = () => <Foglio titolo="Un momento"><p role="status">Apro l'invito.</p></Foglio>

function Fuori({ codice }: { codice: string }) {
  useEffect(() => { ricordaInvito(codice) }, [codice])
  return (
    <Foglio titolo="Ti hanno invitato in un frigo">
      <p>Crea un account per vedere di chi è ed entrare. Su questo dispositivo l'invito ti aspetta: dopo l'iscrizione lo ritrovi.</p>
      <Bottone tipo="conferma" asChild><Link to="/iscriviti">Crea account</Link></Bottone>
      <Collegamento a="/accedi">Ho già un account</Collegamento>
    </Foglio>
  )
}

function Dentro({ codice, utente }: { codice: string; utente: Utente }) {
  // Il codice è nell'indirizzo: il ricordo non serve più.
  useEffect(() => { dimenticaInvito() }, [])
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['invito', codice, utente.id], queryFn: () => guardaInvito(codice),
    gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false,
  })
  // Fissato al tocco di "Entra": entrando tutte le letture si azzerano, e questa pagina non deve cambiare sotto gli occhi.
  const [fissato, fissa] = useState<Anteprima>()
  const invito = fissato ?? data

  if (invito) return <Risposta invito={invito} codice={codice} email={utente.email} fissa={fissa} />
  if (!error || isFetching) return <Attesa />
  return (
    <Foglio titolo="Invito">
      <p role="alert" className="font-semibold text-scaduto">{messaggioErrore(error)}</p>
      <Bottone tipo="conferma" onClick={() => { void refetch() }}>Riprova</Bottone>
    </Foglio>
  )
}

function Risposta({ invito, codice, email, fissa }: { invito: Anteprima; codice: string; email: string; fissa: (a: Anteprima) => void }) {
  if (invito.esito === 'scaduto') {
    return <Chiuso titolo="Questo invito non vale più" testo="È scaduto o è già stato usato, oppure il link è incompleto. Un invito vale 24 ore e per una persona sola: chiedine un altro a chi te l'ha mandato." azione="Apri il tuo frigo" />
  }
  if (invito.esito === 'gia_membro') return <Chiuso titolo="Sei già in questo frigo" testo={`Si chiama ${invito.frigorifero}.`} azione="Apri il frigo" />
  if (invito.esito === 'pieno') {
    return <Chiuso titolo={`Il frigo di ${invito.proprietario} è al completo`} testo={`Ci sono già ${PERSONE_MASSIME} persone, il massimo.`} azione="Apri il tuo frigo" />
  }
  return <Entrare invito={invito} codice={codice} email={email} fissa={fissa} />
}

function Chiuso({ titolo, testo, azione }: { titolo: string; testo: string; azione: string }) {
  return (
    <Foglio titolo={titolo}>
      <p className="wrap-anywhere">{testo}</p>
      <Bottone tipo="conferma" asChild><Link to="/">{azione}</Link></Bottone>
    </Foglio>
  )
}

type Buono = Extract<Anteprima, { proprietario: string }>

function Entrare({ invito, codice, email, fissa }: { invito: Buono; codice: string; email: string; fissa: (a: Anteprima) => void }) {
  const vai = useNavigate(), avvisa = useMessaggio()
  const [scelta, scegli] = useState<(typeof VOCI)[number]['valore']>('porta')
  const [errore, segnala] = useState<string>()
  const [inCorso, segnaCorso] = useState(false)
  // Chi nel frattempo se n'è andato altrove non va spostato.
  const qui = useRef(false)
  useEffect(() => {
    qui.current = true
    return () => { qui.current = false }
  }, [])
  const { proprietario, frigorifero, prodotti, solo } = invito
  const conScelta = solo && prodotti > 0
  const quanti = `Nel tuo frigo hai ${prodotti} ${prodotti === 1 ? 'prodotto' : 'prodotti'}`

  const entra = async () => {
    if (inCorso) return
    segnaCorso(true)
    segnala(undefined)
    fissa(invito)
    try {
      // Si elimina solo se è stato scelto qui. Se il frigo resta ad altri il server non porta via niente; se intanto sono usciti, i prodotti si salvano.
      const esito = await entraNelFrigo(codice, scelta === 'porta')
      if (esito === 'ok') {
        avvisa(`Sei nel frigo di ${proprietario}`)
        if (qui.current) void vai('/', { replace: true })
        return
      }
      if (esito === 'troppi_prodotti') segnala(TROPPI + (conScelta ? ', oppure scegli "Elimina".' : '.'))
      else fissa({ ...invito, esito })
    } catch (e) {
      segnala(messaggioErrore(e))
    }
    segnaCorso(false)
  }

  return (
    <Foglio titolo={`Entri nel frigo di ${proprietario}?`}>
      <p className="wrap-anywhere">Si chiama {frigorifero}. Chi c'è dentro vede e cambia gli stessi prodotti e la stessa lista della spesa.</p>
      {conScelta && (
        <>
          <h2 className="text-[1.375rem]">{quanti}</h2>
          <Scelta legenda={quanti} voci={VOCI} scelta={scelta} onCambia={(v) => { scegli(v); segnala(undefined) }} />
          <p aria-live="polite" className="wrap-anywhere">
            {scelta === 'porta' ? `Passano nel frigo di ${proprietario}, insieme alla tua lista della spesa e alle tue categorie.` : 'Prodotti, lista della spesa e categorie si eliminano per sempre.'}
          </p>
        </>
      )}
      {!solo && <p>Il frigo in cui sei adesso resta alle altre persone, con i suoi prodotti.</p>}
      <p className="text-muted-foreground wrap-anywhere">Stai usando l'account {email}.</p>
      <div role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</div>
      <div className="flex flex-wrap gap-3 *:grow">
        <Bottone tipo="annulla" asChild><Link to="/">Annulla</Link></Bottone>
        <Bottone tipo="conferma" onClick={() => { void entra() }}>{inCorso ? 'Un momento…' : 'Entra'}</Bottone>
      </div>
    </Foglio>
  )
}
