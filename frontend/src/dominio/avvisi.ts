import { type DataIso, GIORNI_PRESTO, giorniTra, perScadenza } from './date.ts'

const SOGLIE = ['scaduto', 'oggi', 'domani', 'presto'] as const
type Soglia = (typeof SOGLIE)[number]
const TITOLI: Record<Soglia, string> = { scaduto: 'Scaduti', oggi: 'Scadono oggi', domani: 'Domani', presto: `Entro ${GIORNI_PRESTO} giorni` }
/** Quanti nomi per soglia: la riga sta sopra i ripiani e non deve spingerli via. */
const NOMI = 3

interface Prodotto { id: string; nome: string; scadenza: DataIso }
/** Per ogni prodotto, la soglia già vista. */
export type Visti = Readonly<Record<string, string>>

function soglia(scadenza: DataIso, oggi: DataIso): Soglia | null {
  const n = giorniTra(oggi, scadenza)
  return n < 0 ? 'scaduto' : n === 0 ? 'oggi' : n === 1 ? 'domani' : n <= GIORNI_PRESTO ? 'presto' : null
}
/** Con la data: se la si corregge l'avviso torna. */
export function chiaveAvviso(scadenza: DataIso, oggi: DataIso): string | null {
  const s = soglia(scadenza, oggi)
  return s && `${scadenza}|${s}`
}
export const daAvvisare = <P extends Prodotto>(prodotti: readonly P[], visti: Visti, oggi: DataIso): P[] =>
  prodotti.filter((p) => { const k = chiaveAvviso(p.scadenza, oggi); return k !== null && visti[p.id] !== k })

/** Solo ciò che c'è adesso: chi non è più nel frigo non resta in memoria. */
export const segnaVisti = (prodotti: readonly Prodotto[], oggi: DataIso): Visti =>
  Object.fromEntries(prodotti.flatMap((p) => { const k = chiaveAvviso(p.scadenza, oggi); return k === null ? [] : [[p.id, k]] }))

export function fraseAvviso(prodotti: readonly Prodotto[], oggi: DataIso): string {
  const inFila = [...prodotti].sort(perScadenza)
  return SOGLIE.flatMap((s) => {
    const nomi = inFila.filter((p) => soglia(p.scadenza, oggi) === s).map((p) => p.nome), altri = nomi.length - NOMI
    if (nomi.length === 0) return []
    return `${TITOLI[s]}: ${nomi.slice(0, NOMI).join(', ')}${altri === 1 ? ' e un altro' : altri > 1 ? ` e altri ${altri}` : ''}.`
  }).join(' ')
}
