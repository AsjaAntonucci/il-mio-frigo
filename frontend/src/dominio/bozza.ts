import type { Trovato } from '@/dati/cerca.ts'
import type { Articolo, DatiArticolo } from './articolo.ts'
import type { Catalogo, Categoria, Posto } from './categorie.ts'
import type { DataIso } from './date.ts'

export type DatiBozza = Omit<DatiArticolo, 'codice' | 'scadenza'> & { scadenza: DataIso | null }
/** Un prodotto mentre si compila la scheda. */
export interface Bozza {
  /** Quello che avrà nel frigo: salvare due volte la stessa bozza non fa due prodotti. */
  id: string
  codice: string | null
  dati: DatiBozza
  /** Scelti da chi compila, o già noti: il nome non li cambia più. */
  aMano: readonly ('categoria' | 'posto')[]
  /** Da dove vengono i dati, se non da chi scrive. */
  fonte: string
}
export type Mancante = 'nome' | 'marca' | 'formato' | 'categoria'

export function nuovaBozza(codice: string | null, trovato?: Trovato): Bozza {
  const { fonte, ...noti } = trovato ?? { fonte: '', nome: '', marca: '', categoria: 'altro', formato: '', posto: 'frigo' as const }
  return {
    id: crypto.randomUUID(), codice, fonte,
    dati: { ...noti, descrizione: '', icona: null, quantita: 1, scadenza: null, stimata: false },
    aMano: noti.categoria === 'altro' ? [] : ['categoria', 'posto'],
  }
}
export function daArticolo({ id, codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata }: Articolo): Bozza {
  return { id, codice, fonte: '', dati: { nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata }, aMano: ['categoria', 'posto'] }
}
export const perIlDatabase = ({ id, codice, dati }: Bozza, scadenza: DataIso): DatiArticolo & { id: string } => ({ id, codice, ...dati, scadenza })

const con = (b: Bozza, dati: Partial<DatiBozza>): Bozza => ({ ...b, dati: { ...b.dati, ...dati } })
const segna = (b: Bozza, campo: 'categoria' | 'posto'): Bozza => (b.aMano.includes(campo) ? b : { ...b, aMano: [...b.aMano, campo] })
const conPosto = (b: Bozza, c: Catalogo): Bozza => (b.aMano.includes('posto') ? b : con(b, { posto: c.postoPer(b.dati.nome, [], b.dati.categoria) }))

/** Categoria e posto seguono il nome finché non li si tocca. */
export function scriviNome(b: Bozza, nome: string, c: Catalogo): Bozza {
  return conPosto(con(b, { nome, ...(!b.aMano.includes('categoria') && { categoria: c.indovina(nome) }) }), c)
}
/** Una categoria creata adesso può non essere ancora nel catalogo: il suo posto arriva con lei. */
export function scegliCategoria(b: Bozza, categoria: Categoria, c: Catalogo, posto?: Posto): Bozza {
  const scelta = segna(con(b, { categoria }), 'categoria')
  return posto && !b.aMano.includes('posto') ? con(scelta, { posto }) : conPosto(scelta, c)
}
export const scegliPosto = (b: Bozza, posto: Posto): Bozza => segna(con(b, { posto }), 'posto')
export const cambia = (b: Bozza, dati: Partial<Omit<DatiBozza, 'nome' | 'categoria' | 'posto'>>): Bozza => con(b, dati)

export function campiMancanti({ dati }: Bozza): Mancante[] {
  return (['nome', 'marca', 'formato', 'categoria'] as const).filter((k) => (k === 'categoria' ? dati.categoria === 'altro' : dati[k].trim() === ''))
}
