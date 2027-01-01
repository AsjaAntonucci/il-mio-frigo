import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { useCatalogo } from '@/dati/catalogo.ts'
import { creaCategoria } from '@/dati/categorie.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { type Categoria, NOMI_POSTI, type Posto, POSTI, type VoceCategoria } from '@/dominio/categorie.ts'
import { BarraAzioni, BottoneSolo } from './BarraAzioni.tsx'
import { Bottone } from './Bottone.tsx'
import { Campo } from './Campo.tsx'
import { CampoRicerca, Scelta } from './Filtri.tsx'
import { useFinestra } from './Finestra.tsx'
import { IconaProdotto } from './IconaProdotto.tsx'

const TITOLO = 'text-[1.375rem] outline-none'
const VOCI_POSTO = POSTI.map((p) => ({ valore: p, nome: NOMI_POSTI[p] }))
const disegnoDi = (v: VoceCategoria): Categoria => (v.mia ? v.icona : v.chiave)

/** Il posto c'è solo se la categoria è stata creata adesso. */
type Scegli = (c: Categoria, posto?: Posto) => void

/** Apre l'elenco nella stessa finestra. Serve <Finestra> intorno. */
export function CampoCategoria({ valore, nome, onCambia }: { valore: Categoria; nome: string; onCambia: Scegli }) {
  const { vai } = useFinestra(), voce = useCatalogo().di(valore), id = useId()
  return (
    <div className="flex flex-col gap-1">
      <span id={`${id}-e`} className="font-semibold">Categoria</span>
      <button type="button" aria-labelledby={`${id}-e ${id}-v`} className="tendina" onClick={() => { vai('Categoria', <ElencoCategorie titolo="Categoria" scelta={voce.chiave} nome={nome} onScelta={onCambia} />) }}>
        <IconaProdotto nome="" categoria={voce.chiave} icona={disegnoDi(voce)} />
        <span id={`${id}-v`}>{voce.nome}</span>
        <Freccia />
      </button>
    </div>
  )
}
/** Larga quanto il segno: così sta davvero a 16 px dal bordo. */
export const Freccia = () => <svg viewBox="0 0 14 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="freccia"><path d="m1 1.5 6 6 6-6" /></svg>

interface ProprietaElenco {
  titolo: string
  scelta: Categoria
  /** Nome del prodotto: le categorie che gli somigliano stanno in cima. */
  nome: string
  /** Per scegliere solo il disegno di una categoria nuova. */
  soloIcone?: boolean
  onScelta: Scegli
}

function ElencoCategorie({ titolo, scelta, nome, soloIcone = false, onScelta }: ProprietaElenco) {
  const { vai, torna } = useFinestra(), catalogo = useCatalogo()
  const [testo, scrivi] = useState('')
  const elenco = useRef<HTMLDivElement>(null)
  // Con il dito la tastiera coprirebbe l'elenco: si apre solo toccando la ricerca.
  const [conMouse] = useState(() => window.matchMedia('(pointer: fine)').matches)
  const cercato = testo.trim()
  const adatte = (l: readonly VoceCategoria[]) => (soloIcone ? l.filter((v) => !v.mia) : l)
  const trovate = cercato ? adatte(catalogo.cerca(cercato)) : []
  const reparti = catalogo.reparti.map((r) => [r, adatte(catalogo.tutte.filter((v) => v.reparto === r))] as const).filter(([, l]) => l.length > 0)
  const vicine = adatte(catalogo.simili(nome)).slice(0, 6)
  const conto = `${trovate.length} ${soloIcone ? (trovate.length === 1 ? 'icona trovata' : 'icone trovate') : trovate.length === 1 ? 'categoria trovata' : 'categorie trovate'}`
  const gruppi = cercato ? (trovate.length > 0 ? [[conto, trovate] as const] : []) : [...(vicine.length > 0 ? [['Adatte al nome', vicine] as const] : []), ...reparti]
  // Con Tab si entra una volta sola nell'elenco: sulla voce scelta, o sulla prima.
  const ingresso = gruppi.flatMap(([g, l]) => l.map((v) => [g, v.chiave] as const)).find(([, c], _, tutte) => c === scelta || !tutte.some((t) => t[1] === scelta))

  const scegli: Scegli = (...c) => { onScelta(...c); torna() }
  const crea = () => { vai('Nuova categoria', <NuovaCategoria nome={cercato} onFatta={(...c) => { torna(); scegli(...c) }} />) }
  const nellaRicerca = (e: KeyboardEvent<HTMLInputElement>) => {
    const prima = elenco.current?.querySelector<HTMLElement>('[role=option]')
    if (!prima) return
    if (e.key === 'Enter' && cercato) { e.preventDefault(); prima.click() }
    if (e.key === 'ArrowDown') { e.preventDefault(); spostaSu(elenco.current?.querySelector<HTMLElement>('[role=option][tabindex="0"]') ?? prima) }
  }
  const salta = (reparto: string) => {
    const gruppo = Array.from(elenco.current?.querySelectorAll<HTMLElement>('[data-reparto]') ?? []).find((g) => g.dataset['reparto'] === reparto)
    const prima = gruppo?.querySelector<HTMLElement>('[role=option]')
    if (!prima) return
    spostaSu(prima)
    gruppo?.scrollIntoView({ block: 'start' })
  }
  return (
    <>
      <div className="vista-testa">
        <h2 tabIndex={-1} data-fuoco={conMouse ? undefined : ''} className={TITOLO}>{titolo}</h2>
        <CampoRicerca etichetta={soloIcone ? "Cerca un'icona" : 'Cerca una categoria'} data-fuoco={conMouse ? '' : undefined} maxLength={60} value={testo} onChange={(e) => { scrivi(e.target.value) }} onKeyDown={nellaRicerca} />
        {!cercato && <div role="group" aria-label="Vai al reparto" className="salti">{reparti.map(([r]) => <button key={r} type="button" onClick={() => { salta(r) }}>{r}</button>)}</div>}
        <p role="status" className="sr-only">{cercato && (trovate.length > 0 ? conto : 'Nessun risultato')}</p>
      </div>
      <div className="corpo">
        {gruppi.length > 0 ? (
          <div ref={elenco} role="listbox" aria-label={titolo} className="categorie" onKeyDown={frecce}>
            {gruppi.map(([g, l]) => <Gruppo key={g} nome={g} voci={l} scelta={scelta} ingresso={ingresso?.[0] === g ? ingresso[1] : undefined} onScelta={scegli} />)}
          </div>
        ) : (
          <div className="grid justify-items-start gap-3">
            <h3>{soloIcone ? 'Nessuna icona trovata' : 'Nessuna categoria trovata'}</h3>
            <p>{soloIcone ? 'Prova con una parola più semplice.' : "Prova con un'altra parola, oppure creala."}</p>
            {!soloIcone && <BottoneSolo tipo="conferma" onClick={crea}>Crea «{cercato}»</BottoneSolo>}
          </div>
        )}
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" onClick={torna}>Indietro</Bottone>
        {!soloIcone && gruppi.length > 0 && <Bottone tipo="modifica" rete onClick={crea}>Nuova categoria</Bottone>}
      </BarraAzioni>
    </>
  )
}

interface ProprietaGruppo { nome: string; voci: readonly VoceCategoria[]; scelta: Categoria; ingresso: Categoria | undefined; onScelta: (c: Categoria) => void }
function Gruppo({ nome, voci, scelta, ingresso, onScelta }: ProprietaGruppo) {
  const id = useId()
  return (
    <section role="group" aria-labelledby={id} data-reparto={nome} style={{ '--caselle': voci.length } as object}>
      {/* Dentro un elenco di scelte un titolo non è ammesso: il nome è l'etichetta del gruppo. */}
      <div id={id} className="reparto">{nome}</div>
      <div className="caselle">
        {voci.map((v) => (
          <button key={v.chiave} type="button" role="option" aria-selected={v.chiave === scelta} tabIndex={v.chiave === ingresso ? 0 : -1} onClick={() => { onScelta(v.chiave) }} className="casella">
            <IconaProdotto nome="" categoria={v.chiave} icona={disegnoDi(v)} misura={52} />
            <span>{v.nome}</span>
            {v.chiave === scelta && <span className="spunta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>}
          </button>
        ))}
      </div>
    </section>
  )
}

function spostaSu(voce: HTMLElement) {
  for (const e of voce.closest('[role=listbox]')?.querySelectorAll<HTMLElement>('[tabindex="0"]') ?? []) e.tabIndex = -1
  voce.tabIndex = 0
  voce.focus({ preventScroll: true })
  // I reparti lontani prendono la loro altezza vera solo quando arrivano in vista, e Safari e Firefox non tengono il segno.
  let ferma = 0, giri = 0
  const mostra = () => {
    const prima = voce.getBoundingClientRect().top
    voce.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    ferma = voce.getBoundingClientRect().top === prima ? ferma + 1 : 0
    if (ferma < 3 && ++giri < 30) requestAnimationFrame(() => { if (document.activeElement === voce) mostra() })
  }
  mostra()
}
type Lato = 'left' | 'right' | 'top' | 'bottom'
const VERSI: Record<string, readonly [vicino: Lato, lontano: Lato, da: Lato, a: Lato, segno: 1 | -1]> = {
  ArrowRight: ['left', 'right', 'top', 'bottom', 1], ArrowLeft: ['right', 'left', 'top', 'bottom', -1],
  ArrowDown: ['top', 'bottom', 'left', 'right', 1], ArrowUp: ['bottom', 'top', 'left', 'right', -1],
}
/** Ci si muove tra le caselle come si vedono. Se in quella direzione non c'è niente, la pagina scorre da sé. */
function frecce(e: KeyboardEvent<HTMLElement>) {
  const ora = e.target as HTMLElement
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || ora.getAttribute('role') !== 'option') return
  const tutte = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role=option]'))
  let meglio = e.key === 'Home' ? tutte[0] : e.key === 'End' ? tutte.at(-1) : undefined
  const verso = VERSI[e.key]
  if (verso) {
    const [vicino, lontano, da, a, segno] = verso, r = ora.getBoundingClientRect()
    let voto = Infinity
    for (const x of tutte) {
      if (x === ora) continue
      const q = x.getBoundingClientRect(), vuoto = (q[vicino] - r[lontano]) * segno
      if (q.width === 0 || vuoto < -2) continue
      const allineata = q[da] < r[a] - 2 && q[a] > r[da] + 2, lato = Math.abs(q[da] + q[a] - r[da] - r[a]) / 2
      // A destra e a sinistra si resta sulla riga; in su e in giù si può cambiare colonna.
      if (!allineata && da === 'top') continue
      const n = allineata ? vuoto + lato / 1000 : 1e6 + vuoto + 2 * lato
      if (n < voto) { voto = n; meglio = x }
    }
  }
  if (!meglio) return
  e.preventDefault()
  spostaSu(meglio)
}

/** Nome, icona, posto e durata. onFatta riceve la categoria creata, o quella che c'era già. */
export function NuovaCategoria({ nome: iniziale, onFatta, onAnnulla }: { nome: string; onFatta: Scegli; onAnnulla?: () => void }) {
  const { vai, torna } = useFinestra(), catalogo = useCatalogo()
  const [nome, scriviNome] = useState(iniziale.charAt(0).toUpperCase() + iniziale.slice(1))
  // Finché non si toccano, icona, posto e giorni seguono il nome.
  const [icona, scegliIcona] = useState<Categoria>()
  const [posto, scegliPosto] = useState<Posto>()
  const [giorni, scriviGiorni] = useState<string>()
  const [errori, segnala] = useState<{ nome?: string | undefined; giorni?: string | undefined; altro?: string }>({})
  const [inCorso, segnaCorso] = useState(false)
  const modulo = useRef<HTMLFormElement>(null)
  const qui = useRef(false)
  useEffect(() => { qui.current = true; return () => { qui.current = false } }, [])

  const vicina = catalogo.simili(nome)[0] ?? catalogo.di('altro')
  const b = {
    nome: nome.replace(/\s+/g, ' ').trim(),
    icona: icona ?? disegnoDi(vicina),
    posto: posto ?? vicina.posto,
    giorni: giorni ?? String(vicina.posto === 'freezer' ? vicina.freezer : vicina.giorni),
  }
  const gia = catalogo.conNome(b.nome)
  const invia = async () => {
    const n = /^\d{1,4}$/.test(b.giorni) ? Number(b.giorni) : 0
    const sbagli = { ...(!b.nome ? { nome: 'Scrivi il nome della categoria.' } : gia ? { nome: `Esiste già: ${gia.nome}.` } : {}), ...(n < 1 || n > 3650 ? { giorni: 'Scrivi un numero di giorni da 1 a 3650.' } : {}) }
    segnala(sbagli)
    if (sbagli.nome ?? sbagli.giorni) {
      modulo.current?.querySelector<HTMLElement>(sbagli.nome ? '[name=nome]' : '[name=giorni]')?.focus()
      return
    }
    segnaCorso(true)
    try {
      const chiave = await creaCategoria({ ...b, giorni: n })
      // Chi intanto ha annullato non se la deve ritrovare scelta.
      if (qui.current) onFatta(chiave, b.posto)
    } catch (e) {
      segnala({ altro: messaggioErrore(e) })
      segnaCorso(false)
    }
  }
  return (
    <form ref={modulo} noValidate className="contents" aria-busy={inCorso} onSubmit={(e) => { e.preventDefault(); if (!inCorso) void invia() }}>
      <div className="corpo">
        <h2 className={TITOLO}>Nuova categoria</h2>
        <div className="grid justify-items-stretch gap-2">
          <Campo etichetta="Nome" name="nome" data-fuoco="" autoComplete="off" maxLength={40} value={nome} errore={errori.nome} onChange={(e) => { scriviNome(e.target.value); segnala((x) => ({ ...x, nome: undefined })) }} />
          {errori.nome && gia && <div><Bottone tipo="modifica" onClick={() => { onFatta(gia.chiave) }}>Usa {gia.nome}</Bottone></div>}
        </div>
        <div className="grid gap-1.5">
          <span className="font-semibold">Icona</span>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="grid size-20 flex-none place-items-center rounded-lg bg-card"><IconaProdotto nome="" categoria="altro" icona={b.icona} misura={56} /></span>
            <Bottone tipo="modifica" onClick={() => { vai("Scegli un'icona", <ElencoCategorie titolo="Scegli un'icona" soloIcone scelta={b.icona} nome={b.nome} onScelta={scegliIcona} />) }}>Cambia icona</Bottone>
          </div>
        </div>
        <div className="grid gap-1.5">
          <span aria-hidden="true" className="font-semibold">Dove si tiene di solito</span>
          <Scelta legenda="Dove si tiene di solito" voci={VOCI_POSTO} scelta={b.posto} onCambia={scegliPosto} />
        </div>
        <Campo etichetta="Quanti giorni dura di solito" name="giorni" inputMode="numeric" autoComplete="off" maxLength={4} aiuto="Serve solo quando usi la data tipica." value={b.giorni} errore={errori.giorni} onChange={(e) => { scriviGiorni(e.target.value); segnala((x) => ({ ...x, giorni: undefined })) }} />
        <p role="alert" className="font-semibold text-scaduto empty:hidden">{errori.altro}</p>
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={onAnnulla ?? torna}>Annulla</Bottone>
        <Bottone tipo="conferma" type="submit" rete>{inCorso ? 'Un momento…' : 'Crea categoria'}</Bottone>
      </BarraAzioni>
    </form>
  )
}
