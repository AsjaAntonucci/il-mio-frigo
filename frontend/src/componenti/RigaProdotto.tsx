import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Articolo } from '@/dominio/articolo.ts'
import type { Categoria } from '@/dominio/categorie.ts'
import { type DataIso, etichettaScadenza, statoScadenza } from '@/dominio/date.ts'
import { IconaProdotto } from './IconaProdotto.tsx'

interface Selezione {
  scelto: boolean
  onCambia: (scelto: boolean) => void
  /** Perché non si può scegliere. */
  impedita?: string
}
/** Una riga si apre oppure si spunta, mai tutte e due. */
type Proprieta = { articolo: Articolo; oggi: DataIso } & (
  | { onApri: (articolo: Articolo) => void; selezione?: never }
  | { selezione: Selezione; onApri?: never }
)

const RIGA = 'flex min-h-15 w-full items-center gap-3 px-3 py-2 text-left'

export function Elenco({ children }: { children: ReactNode }) {
  return <ul className="max-w-colonna divide-y overflow-clip rounded-2xl bg-card text-card-foreground">{children}</ul>
}

/** Una riga da aprire che non è un prodotto. */
export function Riga({ nome, sotto, icona, onApri }: { nome: string; sotto: string; icona: Categoria; onApri: () => void }) {
  return (
    <li>
      <button type="button" onClick={onApri} className={`${RIGA} cursor-pointer -outline-offset-3 hover:bg-muted`}>
        <IconaProdotto nome="" categoria="altro" icona={icona} />
        <span className="min-w-0 wrap-anywhere"><strong className="font-semibold">{nome}</strong> <span className="block text-muted-foreground">{sotto}</span></span>
      </button>
    </li>
  )
}

const FRECCIA = 'size-5 flex-none'
/** Una riga che apre o fa qualcosa, senza cambiare pagina. */
export function Comando({ titolo, sotto, onApri }: { titolo: string; sotto?: string; onApri: () => void }) {
  return (
    <li>
      <button type="button" onClick={onApri} className={`${RIGA} cursor-pointer justify-between px-4 -outline-offset-3 hover:bg-muted`}>
        <span className="min-w-0 wrap-anywhere"><strong className="font-semibold">{titolo}</strong>{sotto && <> <span className="block text-muted-foreground">{sotto}</span></>}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={FRECCIA}><path d="m9 6 6 6-6 6" /></svg>
      </button>
    </li>
  )
}
/** Una persona, con la sua iniziale. Senza onApri si legge soltanto. */
export function RigaPersona({ nome, sotto, onApri }: { nome: string; sotto?: string | undefined; onApri?: (() => void) | undefined }) {
  const dentro = (
    <>
      <span className="persona" aria-hidden="true">{Array.from(nome)[0]?.toUpperCase()}</span>
      {/* Con il testo ingrandito il nome va sotto la lettera, invece di restare in una colonna strettissima. */}
      <span className="flex min-w-0 flex-[1_1_9rem] items-center gap-1">
        <span className="min-w-0 flex-1 wrap-anywhere"><strong className="font-semibold">{nome}</strong>{sotto && <> <span className="block leading-snug text-muted-foreground">{sotto}</span></>}</span>
        {onApri && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={FRECCIA}><path d="m9 6 6 6-6 6" /></svg>}
      </span>
    </>
  )
  return <li>{onApri ? <button type="button" onClick={onApri} className={`${RIGA} cursor-pointer flex-wrap px-4 -outline-offset-3 hover:bg-muted`}>{dentro}</button> : <div className={`${RIGA} flex-wrap px-4`}>{dentro}</div>}</li>
}

/** Una riga che porta altrove: nell'app, o con "fuori" a un altro sito in una scheda nuova. */
export function Voce({ a, titolo, sotto, fuori = false }: { a: string; titolo: string; sotto?: string; fuori?: boolean }) {
  const classi = `${RIGA} justify-between px-4 -outline-offset-3 hover:bg-muted`
  const dentro = (
    <>
      <span className="min-w-0 wrap-anywhere"><strong className="font-semibold">{titolo}</strong>{sotto && <> <span className="block text-muted-foreground">{sotto}</span></>}</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5 flex-none"><path d={fuori ? 'M8 16 17 7M9 7h8v8' : 'm9 6 6 6-6 6'} /></svg>
    </>
  )
  return <li>{fuori ? <a href={a} {...(!a.startsWith('mailto:') && { target: '_blank', rel: 'noreferrer' })} className={classi}>{dentro}</a> : <Link to={a} className={classi}>{dentro}</Link>}</li>
}

/** Per gli elenchi di ricette e spesa, dentro <Elenco>. */
export function RigaProdotto({ articolo: a, oggi, onApri, selezione }: Proprieta) {
  const scaduto = statoScadenza(a.scadenza, oggi) === 'scaduto'
  const sotto = selezione?.impedita ?? a.marca
  const dati = (
    <>
      <IconaProdotto nome={a.nome} categoria={a.categoria} icona={a.icona} />
      {/* Se nome e scadenza non stanno affiancati, la scadenza va sotto: il nome non si schiaccia mai. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
        <span className="min-w-0 flex-[1_1_7rem] wrap-anywhere">
          <strong className="line-clamp-3 font-semibold">{a.nome}</strong>{' '}
          {sotto && <span className="line-clamp-2 text-muted-foreground">{sotto}</span>}
        </span>{' '}
        <span className={`font-semibold ${scaduto ? 'text-scaduto' : ''}`}>{etichettaScadenza(a.scadenza, oggi)}</span>
      </span>
    </>
  )
  if (!selezione) return <li><button type="button" onClick={() => { onApri(a) }} className={`${RIGA} cursor-pointer -outline-offset-3 hover:bg-muted`}>{dati}</button></li>
  const ferma = selezione.impedita !== undefined
  return (
    <li>
      <label className={`${RIGA} ${ferma ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-muted'}`}>
        <input type="checkbox" checked={selezione.scelto} disabled={ferma} onChange={(e) => { selezione.onCambia(e.target.checked) }} className="size-6 flex-none" />
        {dati}
      </label>
    </li>
  )
}
