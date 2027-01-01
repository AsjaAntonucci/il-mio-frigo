import { useCallback, useDeferredValue, useMemo } from 'react'
import { Link, NavigationType, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { CampoRicerca, Scelta } from '@/componenti/Filtri.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Lettura, NonAggiornato } from '@/componenti/Lettura.tsx'
import { Ripiani } from '@/componenti/Ripiani.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import { type Articoli, useArticoli } from '@/dati/articoli.ts'
import type { Articolo } from '@/dominio/articolo.ts'
import { NOMI_POSTI, POSTI } from '@/dominio/categorie.ts'
import { statoScadenza } from '@/dominio/date.ts'
import { filtra, postoDa } from '@/dominio/filtro.ts'
import { useOggi } from '@/lib/useOggi.ts'
import { Avviso } from './Avviso.tsx'
import { indirizzo, useFiltri } from './useFiltri.ts'

const VOCI = [{ valore: 'tutto', nome: 'Tutto' }, ...POSTI.map((p) => ({ valore: p, nome: NOMI_POSTI[p] }))] as const
const prodotti = (n: number) => `${n} ${n === 1 ? 'prodotto' : 'prodotti'}`

export function Elenco() {
  const dati = useArticoli()
  // La finestra del prodotto si apre quando si sa quali prodotti ci sono.
  return (
    <Lettura dati={dati} titolo="Frigo" attesa="Apro il frigo" guasto="Non riesco ad aprire il frigo">
      {dati.articoli.length === 0 ? <Vuoto dati={dati} /> : <Pieno dati={dati} />}<Outlet />
    </Lettura>
  )
}

function Vuoto({ dati }: { dati: Articoli }) {
  return (
    <>
      <Intestazione titolo="Frigo" stato="Nessun prodotto" />
      <NonAggiornato dati={dati} />
      <Stato tipo="vuoto" icone={['latte', 'uova', 'pomodori']} titolo="Il frigo è vuoto" testo="Aggiungi quello che hai in casa: vedrai subito che cosa scade prima." azione={<Bottone tipo="conferma" asChild><Link to="/aggiungi">Aggiungi il primo prodotto</Link></Bottone>} />
    </>
  )
}

function Pieno({ dati }: { dati: Articoli }) {
  const { articoli } = dati
  const oggi = useOggi()
  const vai = useNavigate()
  const { testo, posto, scrivi, scegli, togli, applica } = useFiltri()
  // Prima si vede la lettera scritta, subito dopo l'elenco filtrato.
  const cercato = useDeferredValue(testo)
  const visibili = useMemo(() => filtra(articoli, { testo: cercato, posto }), [articoli, cercato, posto])
  const apri = useCallback((a: Articolo) => {
    applica({ testo: cercato, posto })
    // I filtri vanno con il prodotto: senza, l'elenco sotto tornerebbe intero.
    void vai({ pathname: `/prodotto/${encodeURIComponent(a.id)}`, search: indirizzo({ testo: cercato, posto }) })
  }, [applica, vai, cercato, posto])

  const { state } = useLocation() as { state: { nuovi?: readonly string[] } | string | null }
  const azione = useNavigationType()
  // Tornando indietro non si posano una seconda volta.
  const nuovi = typeof state === 'object' && azione !== NavigationType.Pop ? state?.nuovi : undefined

  const filtrato = cercato.trim() !== '' || posto !== null
  const scaduti = articoli.filter((a) => statoScadenza(a.scadenza, oggi) === 'scaduto').length
  const riassunto = filtrato
    ? `${prodotti(visibili.length)} su ${articoli.length}`
    : prodotti(articoli.length) + (scaduti > 0 ? `, ${scaduti} ${scaduti === 1 ? 'scaduto' : 'scaduti'}` : '')
  return (
    <>
      <Intestazione titolo="Frigo" stato={riassunto}>
        <CampoRicerca etichetta="Cerca un prodotto" maxLength={120} value={testo} onChange={(e) => { scrivi(e.target.value) }} />
        <Scelta legenda="Mostra" voci={VOCI} scelta={posto ?? 'tutto'} onCambia={(v) => { scegli(postoDa(v)) }} />
      </Intestazione>
      <NonAggiornato dati={dati} />
      <Avviso articoli={articoli} oggi={oggi} nascosto={filtrato} />
      {visibili.length > 0
        ? <Ripiani articoli={visibili} oggi={oggi} onApri={apri} filtrato={filtrato} {...(nuovi && { nuovi })} />
        : <Stato tipo="vuoto" titolo="Nessun prodotto trovato" testo="Prova con un'altra parola o un altro posto." azione={<Bottone tipo="modifica" onClick={togli}>Togli i filtri</Bottone>} />}
    </>
  )
}
