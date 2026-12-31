import { CATALOGO, type Categoria, categoriaValida, POSTI, type Posto, semplice } from './categorie.ts'
import { normalizzaCodice } from './codice.ts'
import { type DataIso, dataValida } from './date.ts'
import { LIMITI } from './limiti.ts'
import { MASSIMO_NOME, type VoceSpesa } from './spesa.ts'

/** Dove la 3.1 tiene i suoi dati, su questo dispositivo. La 4.0 li legge soltanto. */
export const CHIAVE_31 = 'frigo-v1'

export interface Articolo31 { id: string; codice: string | null; nome: string; marca: string; categoria: Categoria; quantita: number; posto: Posto; scadenza: DataIso; stimata: boolean; aggiunto: DataIso | null }
export interface Movimento31 { id: string; nome: string; categoria: Categoria; esito: 'consumato' | 'buttato'; quando: DataIso }
export interface Dati31 {
  articoli: Articolo31[]
  spesa: VoceSpesa[]
  movimenti: Movimento31[]
  /** Prodotti senza un nome o una scadenza validi: restano nella 3.1. */
  scartati: number
  /** Nella 3.1 il dispositivo divideva il frigo con altri. */
  collegato: boolean
}

type Riga = Partial<Record<string, unknown>>
const eOggetto = (x: unknown): x is Riga => typeof x === 'object' && x !== null && !Array.isArray(x)
const lista = (x: unknown): Riga[] => (Array.isArray(x) ? x.map((r: unknown) => (eOggetto(r) ? r : {})) : [])

/** Una riga sola, tagliata alla misura. Via anche le mezze emoji: il database rifiuta tutto per una sola. */
const testo = (x: unknown, massimo: number) => (typeof x === 'string' ? Array.from(x.replace(/[\p{Cc}\p{Cs}\s]+/gu, ' ').trim()).slice(0, massimo).join('').trim() : '')
const data = (x: unknown): DataIso | null => (typeof x === 'string' && dataValida(x) && x >= '2000-01-01' && x <= '2100-12-31' ? x : null)
const categoria = (x: unknown, nome: string): Categoria => (typeof x === 'string' && x !== 'altro' && categoriaValida(x) ? x : CATALOGO.indovina(nome))
/** Il numero serve a non copiare due volte. Se manca si ricava dal contenuto: la volta dopo è lo stesso. */
const numero = (x: unknown, contenuto: string) => (typeof x === 'string' && /^[\w-]{1,40}$/.test(x) ? x : Array.from(contenuto).slice(0, 40).join(''))
const unaVolta = <T extends { id: string }>(righe: T[]): T[] => [...new Map(righe.map((r) => [r.id, r])).values()]

function articolo(x: Riga): Articolo31 | null {
  const nome = testo(x.name, LIMITI.nome), scadenza = data(x.exp)
  if (nome === '' || scadenza === null) return null
  return {
    id: numero(x.id, `${scadenza} ${nome}`),
    codice: typeof x.code === 'string' ? normalizzaCodice(x.code) : null,
    nome, marca: testo(x.brand, LIMITI.marca), categoria: categoria(x.food, nome),
    quantita: Math.min(LIMITI.quantita, Math.max(1, Math.trunc(Number(x.qty)) || 1)),
    posto: POSTI.find((p) => p === x.place) ?? 'frigo',
    scadenza, stimata: x.est === true, aggiunto: data(x.added),
  }
}

function spesa(righe: Riga[]): VoceSpesa[] {
  const voci = new Map<string, VoceSpesa>()
  for (const x of righe) {
    const scritto = testo(x.name, MASSIMO_NOME), nome = scritto.charAt(0).toUpperCase() + scritto.slice(1), chiave = semplice(nome)
    // Scritta due volte: resta quella ancora da prendere.
    if (nome !== '' && voci.get(chiave)?.comprata !== false) voci.set(chiave, { id: numero(x.id, nome), nome, categoria: CATALOGO.indovina(nome), comprata: x.done === true })
  }
  // La 3.1 mette le nuove in fondo, la 4.0 in cima.
  return unaVolta([...voci.values()]).reverse()
}

function movimento(x: Riga, oggi: DataIso): Movimento31 | null {
  const nome = testo(x.name, LIMITI.nome), quando = data(x.date), esito = x.type === 'c' ? 'consumato' : x.type === 'b' ? 'buttato' : null
  if (nome === '' || quando === null || quando > oggi || esito === null) return null
  return { id: numero(x.id, `${quando} ${esito} ${nome}`), nome, categoria: categoria(x.food, nome), esito, quando }
}

/** Ciò che la 3.0 o la 3.1 hanno lasciato, già nella forma della 4.0. null se non c'è niente da copiare. */
export function leggi31(salvato: string | null, oggi: DataIso): Dati31 | null {
  let db: unknown
  try { db = JSON.parse(salvato ?? 'null') } catch { return null }
  if (!eOggetto(db)) return null
  const righe = lista(db.items), buoni = righe.map(articolo).filter((a) => a !== null)
  const dati: Dati31 = {
    articoli: unaVolta(buoni), spesa: spesa(lista(db.shop)),
    // Il database ne tiene 5000.
    movimenti: unaVolta(lista(db.log).map((x) => movimento(x, oggi)).filter((m) => m !== null)).slice(-5000),
    scartati: righe.length - buoni.length, collegato: eOggetto(db.sync),
  }
  return dati.articoli.length + dati.spesa.length + dati.movimenti.length > 0 ? dati : null
}
