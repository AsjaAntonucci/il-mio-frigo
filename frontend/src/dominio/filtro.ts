import { type Posto, POSTI } from './categorie.ts'

export interface Filtri { testo: string; posto: Posto | null }

export const postoDa = (testo: string | null): Posto | null => POSTI.find((p) => p === testo) ?? null

/** Per confrontare: senza maiuscole, accenti e apostrofi tipografici. */
const semplice = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").toLowerCase()

/** Ogni parola cercata deve comparire nel nome o nella marca, in qualunque ordine. */
export function filtra<T extends { nome: string; marca: string; posto: Posto }>(articoli: readonly T[], { testo, posto }: Filtri): readonly T[] {
  const parole = semplice(testo).split(/\s+/).filter(Boolean)
  if (parole.length === 0 && posto === null) return articoli
  return articoli.filter((a) => {
    if (posto !== null && a.posto !== posto) return false
    const dove = semplice(`${a.nome} ${a.marca}`)
    return parole.every((p) => dove.includes(p))
  })
}
