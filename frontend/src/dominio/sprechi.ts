import type { Catalogo, Categoria } from './categorie.ts'
import type { DataIso } from './date.ts'

export interface Movimento { esito: 'consumato' | 'buttato'; quantita: number; quando: DataIso; categoria: Categoria }
export interface Mese { /** "2027-02" */ mese: string; buttati: number; consumati: number }
export interface Riassunto { mesi: Mese[]; piuButtate: { nome: string; categoria: Categoria; quantita: number }[] }

const MESI = 6
function ultimiMesi(oggi: DataIso): string[] {
  const ora = Number(oggi.slice(0, 4)) * 12 + Number(oggi.slice(5, 7)) - 1
  return Array.from({ length: MESI }, (_, i) => { const m = ora - MESI + 1 + i; return `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}` })
}
/** Il primo giorno che serve leggere. */
export const inizioSprechi = (oggi: DataIso): DataIso => `${ultimiMesi(oggi)[0] ?? ''}-01`

/** Gli ultimi sei mesi, anche quelli vuoti, e ciò che si butta di più. */
export function riassumiSprechi(righe: readonly Movimento[], oggi: DataIso, catalogo: Catalogo): Riassunto {
  const mesi = ultimiMesi(oggi).map((mese): Mese => ({ mese, buttati: 0, consumati: 0 }))
  const perCategoria = new Map<Categoria, { nome: string; categoria: Categoria; quantita: number }>()
  for (const r of righe) {
    const mese = mesi.find((m) => r.quando.startsWith(m.mese))
    if (!mese) continue
    if (r.esito === 'consumato') { mese.consumati += r.quantita; continue }
    mese.buttati += r.quantita
    const { chiave, nome } = catalogo.di(r.categoria)
    const sua = perCategoria.get(chiave) ?? { nome, categoria: chiave, quantita: 0 }
    sua.quantita += r.quantita
    perCategoria.set(chiave, sua)
  }
  return { mesi, piuButtate: [...perCategoria.values()].sort((a, b) => b.quantita - a.quantita || a.nome.localeCompare(b.nome, 'it')).slice(0, 3) }
}
