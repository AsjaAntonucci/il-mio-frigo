import { type ReactNode, useEffect, useRef, useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { CampoScadenza } from '@/componenti/CampoScadenza.tsx'
import { Scelta } from '@/componenti/Filtri.tsx'
import { useFinestra } from '@/componenti/Finestra.tsx'
import { Legame } from '@/componenti/Legame.tsx'
import { Quantita } from '@/componenti/Quantita.tsx'
import { CampoCategoria, Freccia } from '@/componenti/SceltaCategoria.tsx'
import { Vetrina } from '@/componenti/Vetrina.tsx'
import { nomeDi, salvaArticolo, useArticoli } from '@/dati/articoli.ts'
import { useCatalogo } from '@/dati/catalogo.ts'
import { ErroreDati, messaggioErrore } from '@/dati/errori.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import type { Articolo, DatiArticolo } from '@/dominio/articolo.ts'
import { type Bozza, cambia, campiMancanti, type Mancante, perIlDatabase, scegliCategoria, scegliPosto, scriviNome } from '@/dominio/bozza.ts'
import { NOMI_POSTI, POSTI } from '@/dominio/categorie.ts'
import { dataEstesa } from '@/dominio/date.ts'
import { LIMITI } from '@/dominio/limiti.ts'
import { useOggi } from '@/lib/useOggi.ts'

export type Salvato = DatiArticolo & { id: string }
const TITOLO = 'text-[1.375rem] outline-none wrap-anywhere'
const VOCI_POSTO = POSTI.map((p) => ({ valore: p, nome: NOMI_POSTI[p] }))

/** Un salvataggio alla volta: un doppio tocco non parte due volte. */
function useInvio() {
  const occupato = useRef(false)
  const [inCorso, segna] = useState(false), senzaRete = useSenzaRete()
  const [errore, segnala] = useState<string>()
  const invia = async (azione: () => Promise<void>) => {
    if (occupato.current) return
    occupato.current = true
    segna(true)
    segnala(undefined)
    try { await azione() } catch (e) { segnala(messaggioErrore(e)) } finally { occupato.current = false; segna(false) }
  }
  // Mentre si salva non si esce per sbaglio. Senza rete però la risposta può tardare molto: si deve poter uscire.
  return { inCorso, legato: inCorso && !senzaRete, errore, segnala, invia }
}
/** Un errore in fondo a una scheda lunga resterebbe nascosto: ci si arriva da soli. */
function Avviso({ children }: { children: ReactNode }) {
  const riga = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (children) riga.current?.scrollIntoView({ block: 'nearest' }) }, [children])
  return <p ref={riga} role="alert" className="font-semibold text-scaduto empty:hidden">{children}</p>
}

interface Proprieta {
  bozza: Bozza
  origine: 'codice' | 'mano' | 'modifica'
  /** Solo per una modifica: la versione che si vedeva aprendo. */
  versione?: number
  onBozza?: (b: Bozza) => void
  onSalvato: (a: Salvato) => void
  onAnnulla: () => void
  /** Il codice letto non è di questo prodotto. */
  onRipeti?: () => void
}

/** La stessa scheda per aggiungere e per modificare. In vista c'è solo ciò che manca. */
export function Scheda({ bozza: iniziale, origine, versione, onBozza, onSalvato, onAnnulla, onRipeti }: Proprieta) {
  const { vai, torna } = useFinestra(), catalogo = useCatalogo(), oggi = useOggi(), { articoli } = useArticoli()
  const [b, imposta] = useState(iniziale)
  // Deciso all'apertura: un campo non cambia posto mentre lo si riempie.
  const [mancano] = useState<Mancante[]>(() => (origine === 'codice' ? campiMancanti(iniziale) : []))
  const [errori, segnaErrori] = useState<{ nome?: string | undefined; scadenza?: string | undefined }>({})
  const [aperto, apri] = useState(false)
  const { inCorso, legato, errore, segnala, invia } = useInvio()
  const modulo = useRef<HTMLFormElement>(null)
  const { dati } = b

  const aggiorna = (nuova: Bozza) => { imposta(nuova); onBozza?.(nuova); segnala(undefined) }
  useEffect(() => { modulo.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus() }, [errori])

  const nomeInVista = origine === 'mano' || mancano.includes('nome')
  const salva = (e: React.SubmitEvent) => {
    e.preventDefault()
    const scadenza = dati.scadenza, senzaNome = dati.nome.trim() === ''
    if (scadenza === null || senzaNome) {
      if (senzaNome && !nomeInVista) apri(true)
      segnaErrori({ nome: senzaNome ? 'Scrivi il nome del prodotto.' : undefined, scadenza: scadenza === null ? 'Scrivi la scadenza che leggi sulla confezione.' : undefined })
      return
    }
    const pronto = perIlDatabase(b, scadenza)
    // Mentre si salva i campi si bloccano: il fuoco non deve perdersi con loro.
    modulo.current?.querySelector<HTMLElement>('[type=submit]')?.focus({ preventScroll: true })
    const fatto = (a: Salvato) => { torna(); onSalvato(a) }
    void invia(async () => {
      if (versione === undefined) {
        const gemello = b.codice === null ? undefined : articoli.find((a) => a.id !== b.id && a.codice === b.codice && a.scadenza === scadenza && a.posto === dati.posto)
        if (gemello) vai('Ne hai già', <Doppione gemello={gemello} nuovo={pronto} onSalvato={fatto} />)
        else { await aggiungi(pronto); onSalvato(pronto) }
        return
      }
      const r = await salvaArticolo(pronto, versione)
      if (r.esito === 'ok') onSalvato(pronto)
      else if (r.esito === 'eliminato') vai('Non è più nel frigo', <Tolto dati={pronto} onSalvato={fatto} />)
      else { const chi = await nomeDi(r.attuale.modificato_da); vai('Modificato da un altro', <Conflitto miei={pronto} attuale={r.attuale} chi={chi} onSalvato={fatto} onLascia={onAnnulla} />) }
    })
  }

  const campi: Record<Mancante, ReactNode> = {
    nome: <Campo key="nome" etichetta="Nome" name="nome" data-fuoco={nomeInVista ? '' : undefined} autoComplete="off" maxLength={LIMITI.nome} value={dati.nome} errore={errori.nome} onChange={(e) => { aggiorna(scriviNome(b, e.target.value, catalogo)); if (errori.nome) segnaErrori((x) => ({ ...x, nome: undefined })) }} />,
    marca: <Campo key="marca" etichetta="Marca" autoComplete="off" maxLength={LIMITI.marca} value={dati.marca} onChange={(e) => { aggiorna(cambia(b, { marca: e.target.value })) }} />,
    formato: <Campo key="formato" etichetta="Formato" placeholder="Per esempio 500 g" autoComplete="off" maxLength={LIMITI.formato} value={dati.formato} onChange={(e) => { aggiorna(cambia(b, { formato: e.target.value })) }} />,
    categoria: <CampoCategoria key="categoria" valore={dati.categoria} nome={dati.nome} onCambia={(c, posto) => { aggiorna(scegliCategoria(b, c, catalogo, posto)) }} />,
  }
  const inVista: Mancante[] = origine === 'mano' ? ['nome'] : mancano
  const chiusi = (['nome', 'marca', 'formato', 'categoria'] as const).filter((k) => !inVista.includes(k))
  const altriInVista = inVista.filter((k) => k !== 'nome')
  const frase = origine !== 'codice' || mancano.length === 0 ? null : mancano.includes('nome') ? 'Non conosciamo ancora questo prodotto. Scrivi il nome e la scadenza.' : 'Prodotto trovato, ma mancano dei dati.'
  return (
    <form ref={modulo} noValidate className="contents" aria-busy={inCorso} onSubmit={salva}>
      <Vetrina nome={dati.nome.trim()} marca={dati.marca.trim()} formato={dati.formato.trim()} categoria={dati.categoria} icona={dati.icona} scadenza={dati.scadenza} oggi={oggi} fuoco={false} />
      <fieldset disabled={inCorso} className="corpo min-w-0">
        {frase && <p>{frase}</p>}
        {nomeInVista && campi.nome}
        <CampoScadenza fuoco={!nomeInVista} valore={dati.scadenza} stimata={dati.stimata} tipica={catalogo.scadenzaTipica(dati.categoria, dati.posto, oggi)} oggi={oggi} errore={errori.scadenza} onCambia={(scadenza, stimata) => { aggiorna(cambia(b, { scadenza, stimata })); if (errori.scadenza) segnaErrori((x) => ({ ...x, scadenza: undefined })) }} />
        {altriInVista.map((k) => campi[k])}
        <div className="fila">
          <Quantita etichetta="Quantità" valore={dati.quantita} min={1} max={LIMITI.quantita} onCambia={(quantita) => { aggiorna(cambia(b, { quantita })) }} />
          <div className="grid gap-1.5">
            <span aria-hidden="true" className="font-semibold">Dove lo metti</span>
            <Scelta legenda="Dove lo metti" voci={VOCI_POSTO} scelta={dati.posto} onCambia={(p) => { aggiorna(scegliPosto(b, p)) }} />
          </div>
        </div>
        {chiusi.length > 0 && (
          <details className="altri" open={aperto} onToggle={(e) => { apri(e.currentTarget.open) }}>
            <summary>{origine === 'mano' ? 'Marca, formato, categoria' : 'Tutti i dati'}<Freccia /></summary>
            <div className="grid gap-4.5">{chiusi.map((k) => campi[k])}</div>
          </details>
        )}
        {b.fonte === 'openfoodfacts' && b.codice && <p className="text-[0.9375rem] text-muted-foreground">Dati da <a href={`https://world.openfoodfacts.org/product/${b.codice}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-3">Open Food Facts</a></p>}
        {onRipeti && <div><Legame onClick={onRipeti}>Non è questo? Ripeti la scansione</Legame></div>}
        <Avviso>{errore}</Avviso>
      </fieldset>
      <BarraAzioni>
        <Bottone tipo="annulla" disabled={legato} onClick={onAnnulla}>Annulla</Bottone>
        <Bottone tipo="conferma" type="submit" rete>{inCorso ? 'Un momento…' : origine === 'modifica' ? 'Salva' : 'Salva prodotto'}</Bottone>
      </BarraAzioni>
    </form>
  )
}

/** Un conflito qui vuol dire che c'è già: salvato prima, e poi cambiato da qualcuno. */
async function aggiungi(a: Salvato) {
  if ((await salvaArticolo(a)).esito === 'eliminato') throw new ErroreDati('server')
}

function Doppione({ gemello: primo, nuovo, onSalvato }: { gemello: Articolo; nuovo: Salvato; onSalvato: (a: Salvato) => void }) {
  const { torna } = useFinestra()
  const [gemello, imposta] = useState(primo)
  const { legato, errore, segnala, invia } = useInvio()
  const totale = gemello.quantita + nuovo.quantita
  const unisci = async () => {
    const insieme = { ...gemello, quantita: totale }, r = await salvaArticolo(insieme, gemello.versione)
    if (r.esito === 'conflitto') { imposta(r.attuale); segnala('È cambiato proprio adesso. Ricontrolla e scegli di nuovo.'); return }
    if (r.esito === 'eliminato') { await aggiungi(nuovo); onSalvato(nuovo); return }
    onSalvato(insieme)
  }
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>Ne hai già {gemello.quantita} con questa scadenza</h2>
        <p>{gemello.nome}, {dataEstesa(gemello.scadenza)}.</p>
        <Avviso>{errore}</Avviso>
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" disabled={legato} onClick={torna}>Indietro</Bottone>
        <Bottone tipo="modifica" rete onClick={() => { void invia(async () => { await aggiungi(nuovo); onSalvato(nuovo) }) }}>Aggiungi a parte</Bottone>
        {totale <= LIMITI.quantita && <Bottone tipo="conferma" rete onClick={() => { void invia(unisci) }}>Porta a {totale}</Bottone>}
      </BarraAzioni>
    </>
  )
}

function Conflitto({ miei, attuale: primo, chi, onSalvato, onLascia }: { miei: Salvato; attuale: Articolo; chi: string | null; onSalvato: (a: Salvato) => void; onLascia: () => void }) {
  const catalogo = useCatalogo()
  const [attuale, imposta] = useState(primo)
  // Uno solo: se la risposta si perde e si riprova, non diventano due prodotti.
  const [altroId] = useState(() => crypto.randomUUID())
  const { legato, errore, segnala, invia } = useInvio()
  const legge = (a: Salvato) => ({
    Nome: a.nome, Marca: a.marca || 'nessuna', Formato: a.formato || 'nessuno', Categoria: catalogo.di(a.categoria).nome,
    Quantità: String(a.quantita), Dove: NOMI_POSTI[a.posto], Scadenza: dataEstesa(a.scadenza) + (a.stimata ? ', stimata' : ''),
  })
  const suoi = Object.entries(legge(attuale)), mio = Object.values(legge(miei))
  const tieni = async () => {
    const r = await salvaArticolo(miei, attuale.versione)
    if (r.esito === 'conflitto') { imposta(r.attuale); segnala('È cambiato di nuovo proprio adesso. Ricontrolla e scegli.'); return }
    if (r.esito === 'eliminato') { await aggiungi({ ...miei, id: altroId }) }
    onSalvato(miei)
  }
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>{chi ? `Modificato da ${chi}` : 'Modificato nel frattempo'}</h2>
        <p>Mentre lo modificavi {miei.nome} è cambiato. Adesso nel frigo c'è scritto:</p>
        <dl className="dati">
          {suoi.map(([nome, valore], i) => valore !== mio[i] && <div key={nome} className="contents"><dt>{nome}</dt><dd>{valore} <span className="font-normal">(tu: {mio[i]})</span></dd></div>)}
        </dl>
        <Avviso>{errore}</Avviso>
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" disabled={legato} onClick={onLascia}>Lascia così</Bottone>
        <Bottone tipo="conferma" rete onClick={() => { void invia(tieni) }}>Tieni i miei</Bottone>
      </BarraAzioni>
    </>
  )
}

function Tolto({ dati, onSalvato }: { dati: Salvato; onSalvato: (a: Salvato) => void }) {
  const { chiudi } = useFinestra()
  const [nuovo] = useState(() => ({ ...dati, id: crypto.randomUUID() }))
  const { legato, errore, invia } = useInvio()
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>Non è più nel frigo</h2>
        <p className="wrap-anywhere">Qualcuno ha tolto {dati.nome} dal frigo mentre lo modificavi.</p>
        <Avviso>{errore}</Avviso>
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" disabled={legato} onClick={() => { void chiudi() }}>Chiudi</Bottone>
        <Bottone tipo="conferma" rete onClick={() => { void invia(async () => { await aggiungi(nuovo); onSalvato(nuovo) }) }}>Rimettilo</Bottone>
      </BarraAzioni>
    </>
  )
}
