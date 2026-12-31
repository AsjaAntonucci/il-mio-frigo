import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { chiesto31, copia31, type Copiati, dati31, segnaChiesto31 } from '@/dati/copia31.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { useSessione } from '@/dati/sessione.tsx'
import type { Dati31 } from '@/dominio/importa31.ts'
import { Foglio } from './ModuloAccesso.tsx'

const quanti = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`
/** "2 prodotti e 1 voce di spesa"; vuoto se non ci sono né gli uni né le altre. */
export const prodottiESpesa = (prodotti: number, spesa: number) =>
  [prodotti > 0 && quanti(prodotti, 'prodotto', 'prodotti'), spesa > 0 && quanti(spesa, 'voce di spesa', 'voci di spesa')].filter(Boolean).join(' e ')

/** La prima volta che si apre il frigo, su un dispositivo che ha ancora i dati della 3.1, si chiede se copiarli. */
export function PrimaCopia({ children }: { children: ReactNode }) {
  const { pathname } = useLocation(), senzaRete = useSenzaRete()
  const [proponi] = useState(() => pathname === '/' && !senzaRete && !chiesto31() && dati31() !== null)
  return proponi ? <Navigate to="/importa" replace /> : children
}

export function Importa() {
  const { stato, utente } = useSessione()
  const [dati] = useState(dati31)
  if (stato === 'fuori') return <Navigate to="/accedi" replace state={{ da: '/importa' }} />
  if (!utente) return <Foglio titolo="Un momento"><p role="status">Apro il frigo.</p></Foglio>
  if (dati) return <Copiare key={utente.id} dati={dati} email={utente.email} />
  return (
    <Foglio titolo="Niente da copiare">
      <p>Su questo dispositivo non ci sono prodotti della 3.1. Se la usavi altrove, apri l'app da lì.</p>
      <Bottone tipo="conferma" asChild><Link to="/">Apri il frigo</Link></Bottone>
    </Foglio>
  )
}

function esito({ prodotti, spesa, movimenti }: Copiati) {
  const cosa = prodottiESpesa(prodotti, spesa)
  if (cosa !== '') return `${prodotti + spesa === 1 ? (prodotti === 1 ? 'Copiato' : 'Copiata') : prodotti === 0 ? 'Copiate' : 'Copiati'} ${cosa}`
  return movimenti > 0 ? 'Copiato ciò che avevi consumato o buttato' : 'Era già tutto copiato'
}

function Copiare({ dati, email }: { dati: Dati31; email: string }) {
  const vai = useNavigate(), avvisa = useMessaggio(), senzaRete = useSenzaRete()
  const [errore, segnala] = useState<string>()
  const [inCorso, segnaCorso] = useState(false)
  // Chi nel frattempo se n'è andato altrove non va spostato.
  const qui = useRef(false)
  useEffect(() => {
    qui.current = true
    return () => { qui.current = false }
  }, [])
  const frigo = () => { segnaChiesto31(); if (qui.current) void vai('/', { replace: true }) }
  const { articoli, spesa, movimenti, scartati, collegato } = dati

  const copia = async () => {
    if (inCorso) return
    segnaCorso(true)
    segnala(undefined)
    try {
      avvisa(esito(await copia31(dati)))
      frigo()
    } catch (e) {
      segnala(messaggioErrore(e))
      segnaCorso(false)
    }
  }

  return (
    <Foglio titolo="Copi i prodotti della 3.1?">
      <p>La versione di prima ha lasciato su questo dispositivo:</p>
      <ul className="grid list-disc gap-1 pl-5 font-semibold">
        {articoli.length > 0 && <li>{quanti(articoli.length, 'prodotto', 'prodotti')}</li>}
        {spesa.length > 0 && <li>{quanti(spesa.length, 'voce di spesa', 'voci di spesa')}</li>}
        {movimenti.length > 0 && <li>{quanti(movimenti.length, 'prodotto consumato o buttato', 'prodotti consumati o buttati')}</li>}
      </ul>
      {scartati > 0 && <p>{scartati === 1 ? '1 prodotto resta fuori' : `${scartati} prodotti restano fuori`}: manca il nome o una scadenza valida.</p>}
      <p>Li vede anche chi è nel tuo frigo. Nella 3.1 resta tutto com'è, e ciò che hai già copiato non si ripete.</p>
      {collegato && <p>Nella 3.1 questo dispositivo è collegato ad altri: ciò che aggiungi qui non arriva a loro.</p>}
      <p className="text-muted-foreground wrap-anywhere">Stai usando l'account {email}.</p>
      <p role="status" className="font-semibold empty:hidden">{senzaRete && 'Senza rete non si può copiare. Riprova quando torna.'}</p>
      <div role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</div>
      <div className="flex flex-wrap gap-3 *:grow">
        <Bottone tipo="annulla" onClick={frigo}>Non ora</Bottone>
        <Bottone tipo="conferma" rete onClick={() => { void copia() }}>{inCorso ? 'Un momento…' : 'Copia tutto'}</Bottone>
      </div>
    </Foglio>
  )
}
