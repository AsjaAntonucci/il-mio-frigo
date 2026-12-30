import { type DataIso, dataValida } from './date.ts'

export type Letta = { data: DataIso; soloMese: boolean } | { manca: true } | { errore: true }

const due = (n: number) => String(n).padStart(2, '0')
const giorno = (anno: number, mese: number, g: number): DataIso | null => {
  const d = `${anno}-${due(mese)}-${due(g)}`
  return dataValida(d) ? d : null
}
const fineMese = (anno: number, mese: number): DataIso | null => (mese >= 1 && mese <= 12 ? new Date(Date.UTC(anno, mese, 0)).toISOString().slice(0, 10) : null)

/** Una cifra sola prima di una barra vale con lo zero davanti: "5/1/27" è "050127". */
const cifre = (testo: string) => testo.replace(/^([1-9])\D/, '0$1/').replace(/^(\d\d)\D([1-9])\D/, '$1/0$2/').replace(/\D/g, '')

/** La data scritta con i soli numeri, come sulla confezione: giorno, mese e anno, oppure solo mese e anno. */
export function leggiScadenza(testo: string): Letta {
  const c = cifre(testo), n = (da: number, a: number) => Number(c.slice(da, a))
  if (c.length > 8) return { errore: true }
  if (c.length === 8) {
    const d = giorno(n(4, 8), n(2, 4), n(0, 2))
    return d && n(4, 6) === 20 ? { data: d, soloMese: false } : { errore: true }
  }
  if (c.length !== 6) return { manca: true }
  // "112028": 20 non è un mese, quindi sulla confezione ci sono solo mese e anno.
  if (n(2, 4) === 20) {
    const d = fineMese(n(2, 6), n(0, 2))
    return d ? { data: d, soloMese: true } : { errore: true }
  }
  const d = giorno(2000 + n(4, 6), n(2, 4), n(0, 2))
  if (!d) return { errore: true }
  // "311220" è l'inizio di "31122028".
  return n(4, 6) === 20 ? { manca: true } : { data: d, soloMese: false }
}

/** Mette le barre mentre si scrive. "1/2/27" diventa "01/02/27". */
export function componiScadenza(testo: string): string {
  const c = cifre(testo).slice(0, 8)
  if (c.length === 6 && c.slice(2, 4) === '20') return `${c.slice(0, 2)}/${c.slice(2)}`
  return [c.slice(0, 2), c.slice(2, 4), c.slice(4)].filter(Boolean).join('/')
}

export const scriviScadenza = (d: DataIso): string => d.split('-').reverse().join('/')
