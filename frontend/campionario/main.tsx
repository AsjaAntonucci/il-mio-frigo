import '@/lib/senza-eval.ts'
import { StrictMode, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Outlet, Route, Routes, useNavigate, useParams } from 'react-router'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { Finestra, useFinestra } from '@/componenti/Finestra.tsx'
import { Guscio } from '@/componenti/Guscio.tsx'
import { caricaDisegni } from '@/componenti/icone/carica.ts'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { CampoRicerca, Scelta } from '@/componenti/Filtri.tsx'
import { Elenco, RigaProdotto } from '@/componenti/RigaProdotto.tsx'
import { ProviderMessaggio, useMessaggio } from '@/componenti/Messaggio.tsx'
import { Quantita } from '@/componenti/Quantita.tsx'
import { Ripiani } from '@/componenti/Ripiani.tsx'
import { CampoScadenza } from '@/componenti/CampoScadenza.tsx'
import { CampoCategoria } from '@/componenti/SceltaCategoria.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import type { Articolo } from '@/dominio/articolo.ts'
import { statoScadenza } from '@/dominio/date.ts'
import { filtra, postoDa } from '@/dominio/filtro.ts'
import { FinestraProdotto } from '@/schermate/frigo/Dettaglio.tsx'
import { ESTREMI, OGGI, PRODOTTI } from './dati.ts'
import { fuocoAlTocco } from '@/lib/fuoco.ts'
import '@/index.css'

function Frigo({ titolo, articoli }: { titolo: string; articoli: readonly Articolo[] }) {
  const vai = useNavigate()
  const [posto, scegli] = useState<string>('tutto')
  const visibili = useMemo(() => filtra(articoli, { testo: '', posto: postoDa(posto) }), [articoli, posto])
  const apri = (a: Articolo) => { void vai(`/prodotto/${encodeURIComponent(a.id)}`) }
  const scaduti = articoli.filter((a) => statoScadenza(a.scadenza, OGGI) === 'scaduto').length
  return (
    <>
      <Intestazione titolo={titolo} stato={`${articoli.length} prodotti, ${scaduti} ${scaduti === 1 ? 'scaduto' : 'scaduti'}`}>
        <CampoRicerca etichetta="Cerca un prodotto" />
        <Scelta legenda="Mostra" voci={['Tutto', 'Frigo', 'Freezer', 'Dispensa'].map((n) => ({ valore: n.toLowerCase(), nome: n }))} scelta={posto} onCambia={scegli} />
      </Intestazione>
      <Ripiani articoli={visibili} oggi={OGGI} onApri={apri} filtrato={posto !== 'tutto'} />
      <Outlet />
    </>
  )
}

function Prodotto() {
  const { id } = useParams()
  const avvisa = useMessaggio()
  return <FinestraProdotto id={id} articolo={[...PRODOTTI, ...ESTREMI].find((x) => x.id === id)} oggi={OGGI} aggiuntoDa="Te" onTogli={(a, esito) => { avvisa(`${a.nome}: ${esito}`) }} />
}

function Pulsanti() {
  const [n, imposta] = useState(1)
  return (
    <>
      <Intestazione titolo="Pulsanti" stato="Tutti i tipi, e la quantità" />
      <Quantita etichetta="Quantità" valore={n} min={1} max={3} onCambia={imposta} />
      <BarraAzioni>
        <Bottone tipo="conferma">Consumato</Bottone>
        <Bottone tipo="modifica">Modifica</Bottone>
        <Bottone tipo="elimina">Buttato</Bottone>
        <Bottone tipo="neutro" asChild><Link to="/">Chiudi</Link></Bottone>
      </BarraAzioni>
    </>
  )
}

function Ricette() {
  const vai = useNavigate()
  return (
    <>
      <Intestazione titolo="Ricette" stato="Prodotti da usare per primi" />
      <Elenco>{PRODOTTI.slice(1, 4).map((a) => <RigaProdotto key={a.id} articolo={a} oggi={OGGI} onApri={() => { void vai(`/prodotto/${encodeURIComponent(a.id)}`) }} />)}</Elenco>
      <BarraAzioni><Bottone tipo="conferma" asChild><Link to="/ricette/crea">Crea una ricetta</Link></Bottone></BarraAzioni>
    </>
  )
}

function Crea() {
  const [scelti, imposta] = useState<ReadonlySet<string>>(new Set())
  const cambia = (id: string) => (si: boolean) => { imposta((prima) => { const dopo = new Set(prima); if (si) dopo.add(id); else dopo.delete(id); return dopo }) }
  return (
    <>
      <Intestazione titolo="Crea una ricetta" stato="Spunta i prodotti che vuoi usare" />
      <Elenco>
        {PRODOTTI.map((a) => (
          <RigaProdotto key={a.id} articolo={a} oggi={OGGI} selezione={{ scelto: scelti.has(a.id), onCambia: cambia(a.id), ...(statoScadenza(a.scadenza, OGGI) === 'scaduto' ? { impedita: 'Non si può usare' } : {}) }} />
        ))}
      </Elenco>
      <div className="h-5 flex-none" />
      <BarraAzioni>
        <Bottone tipo="conferma" disabled={scelti.size === 0}>{scelti.size === 0 ? 'Scegli un prodotto' : `Crea con ${scelti.size} ${scelti.size === 1 ? 'prodotto' : 'prodotti'}`}</Bottone>
        <Bottone tipo="annulla" asChild><Link to="/ricette">Annulla</Link></Bottone>
      </BarraAzioni>
    </>
  )
}

function ProvaFinestra() {
  const vai = useNavigate()
  return <><Intestazione titolo="Finestra" /><Finestra titolo="Nuovo prodotto" onChiudi={() => { void vai('/profilo') }}><Modulo /></Finestra></>
}
function Modulo() {
  const { vai, chiudi } = useFinestra(), avvisa = useMessaggio()
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">Nuovo prodotto</h2>
        <Campo etichetta="Nome" /><Campo etichetta="Marca" /><Campo etichetta="Formato" aiuto="Per esempio 500 g." />
        <div><Bottone tipo="modifica" onClick={() => { vai('Categoria', <Categorie />) }}>Cambia categoria</Bottone></div>
      </div>
      <BarraAzioni><Bottone tipo="annulla" onClick={() => { void chiudi() }}>Annulla</Bottone><Bottone tipo="conferma" onClick={() => { void chiudi().then(() => { avvisa('Latte salvato', () => undefined) }) }}>Salva</Bottone></BarraAzioni>
    </>
  )
}
function ProvaCategoria() {
  const [c, imposta] = useState('altro'), [nome, scrivi] = useState('Prosciutto cotto'), vai = useNavigate()
  return <><Intestazione titolo="Categoria" /><Finestra titolo="Scheda" onChiudi={() => { void vai('/profilo') }}><div className="corpo"><h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">Scheda</h2><Campo etichetta="Nome del prodotto" value={nome} onChange={(e) => { scrivi(e.target.value) }} /><CampoCategoria valore={c} nome={nome} onCambia={imposta} /></div></Finestra></>
}
function ProvaScadenza() {
  const [v, imposta] = useState<{ data: string | null; stimata: boolean }>({ data: null, stimata: false }), vai = useNavigate()
  return <><Intestazione titolo="Scadenza" /><Finestra titolo="Scheda" onChiudi={() => { void vai('/profilo') }}><div className="corpo"><h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">Scheda</h2><CampoScadenza valore={v.data} stimata={v.stimata} tipica="2027-01-06" oggi="2026-12-30" onCambia={(data, stimata) => { imposta({ data, stimata }) }} /></div></Finestra></>
}
function Categorie() {
  const { torna } = useFinestra()
  return <><div className="corpo"><h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none">Categoria</h2><p>Qui ci saranno le categorie.</p></div><BarraAzioni><Bottone tipo="neutro" onClick={torna}>Indietro</Bottone></BarraAzioni></>
}

const RIPROVA = <Bottone tipo="conferma">Riprova</Bottone>
const PAGINE = [
  ['/profilo/estremi', 'Nomi al limite e tutte le icone'], ['/profilo/caricamento', 'Caricamento'], ['/profilo/errore', 'Errore'], ['/profilo/senza-rete', 'Senza rete'], ['/profilo/finestra', 'Finestra e messaggio'], ['/profilo/scadenza', 'Scadenza'], ['/profilo/categoria', 'Scelta della categoria'], ['/profilo/pulsanti', 'Pulsanti e quantità'],
] as const
function Profilo() {
  return (
    <>
      <Intestazione titolo="Profilo" stato="Nel campionario: le altre pagine di prova" />
      <Elenco>{PAGINE.map(([a, nome]) => <li key={a}><Link to={a} className="flex min-h-15 items-center px-4 font-semibold -outline-offset-3 hover:bg-muted">{nome}</Link></li>)}</Elenco>
    </>
  )
}

const radice = document.getElementById('root')
if (!radice) throw new Error('Manca #root in index.html')
fuocoAlTocco()
void caricaDisegni()
createRoot(radice).render(
  <StrictMode>
    <HashRouter><ProviderMessaggio>
      <Guscio>
        <Routes>
          <Route path="/" element={<Frigo titolo="Frigo" articoli={PRODOTTI} />}><Route path="prodotto/:id" element={<Prodotto />} /></Route>
          <Route path="/ricette" element={<Ricette />} />
          <Route path="/ricette/crea" element={<Crea />} />
          <Route path="/aggiungi" element={<><Intestazione titolo="Aggiungi" /><Stato tipo="vuoto" titolo="La fotocamera arriva più avanti" testo="Per ora puoi scrivere i dati del prodotto." azione={<Bottone tipo="conferma">Aggiungi a mano</Bottone>} /></>} />
          <Route path="/spesa" element={<><Intestazione titolo="Spesa" /><Stato tipo="vuoto" icone={['pane', 'mele', 'caffe']} titolo="La lista è vuota" testo="Aggiungi quello che devi comprare." azione={<Bottone tipo="conferma">Aggiungi alla spesa</Bottone>} /></>} />
          <Route path="/profilo" element={<Profilo />} />
          <Route path="/profilo/estremi" element={<Frigo titolo="Estremi" articoli={ESTREMI} />} />
          <Route path="/profilo/finestra" element={<ProvaFinestra />} />
          <Route path="/profilo/categoria" element={<ProvaCategoria />} />
          <Route path="/profilo/scadenza" element={<ProvaScadenza />} />
          <Route path="/profilo/pulsanti" element={<Pulsanti />} />
          <Route path="/profilo/caricamento" element={<><Intestazione titolo="Frigo" /><Stato tipo="caricamento" titolo="Apro il frigo" testo="Un momento." /></>} />
          <Route path="/profilo/errore" element={<><Intestazione titolo="Frigo" /><Stato tipo="errore" titolo="Non riesco ad aprire il frigo" testo="Il servizio non risponde. I tuoi prodotti sono al sicuro." azione={RIPROVA} /></>} />
          <Route path="/profilo/senza-rete" element={<><Intestazione titolo="Frigo" /><Stato tipo="senza-rete" titolo="Sei senza rete" testo="Controlla la connessione, poi riprova." azione={RIPROVA} /></>} />
        </Routes>
      </Guscio>
    </ProviderMessaggio></HashRouter>
  </StrictMode>,
)
