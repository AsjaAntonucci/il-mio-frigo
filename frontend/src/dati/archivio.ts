/* Lettura di Open Food Facts. La usano sia la funzione sul server (supabase/functions/cerca-prodotto) sia il telefono
   quando il server è al limite: qui dentro solo codice che gira in entrambi, senza librerie. */
import { BASI, CATALOGO, type Categoria, type Posto } from '../dominio/categorie.ts'
import { LIMITI } from '../dominio/limiti.ts'

export interface SchedaTrovata { nome: string; marca: string; categoria: Categoria; formato: string; posto: Posto }
export type RispostaArchivio =
  | { esito: 'trovato'; prodotto: SchedaTrovata }
  | { esito: 'sconosciuto' }
  /** L'archivio limita le letture di chi chiede: da un altro indirizzo può rispondere. */
  | { esito: 'occupato' }
  | { esito: 'non_raggiungibile' }

const CAMPI = 'product_type,product_name,product_name_it,brands,quantity,categories_tags'
/** Gli archivi gemelli non contengono cibo, qualunque cosa faccia pensare il nome ("Crema alle mandorle"). */
const TIPI = new Map<unknown, Categoria>([['beauty', 'igiene'], ['petfood', 'animali'], ['product', 'casa']])

type Dati = Record<string, unknown>
const oggetto = (v: unknown): v is Dati => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Una riga pulita e non più lunga del campo. Le mezze emoji e il carattere zero farebbero fallire il database. */
function pulisci(v: unknown, massimo: number): string {
  if (typeof v !== 'string') return ''
  const riga = v.replace(/[\p{Cc}\p{Cs}\s]+/gu, ' ').trim()
  return Array.from(riga).slice(0, massimo).join('').trim()
}

function scheda(p: Dati): SchedaTrovata | null {
  const nome = pulisci(p.product_name_it, LIMITI.nome) || pulisci(p.product_name, LIMITI.nome)
  if (nome === '') return null
  const tag = Array.isArray(p.categories_tags) ? p.categories_tags.filter((t) => typeof t === 'string') : []
  const indovinata = CATALOGO.indovina(nome, tag)
  const tipo = TIPI.get(p.product_type)
  const categoria = tipo !== undefined && !('nonAlimentare' in BASI[CATALOGO.di(indovinata).base]) ? tipo : indovinata
  // Sulle confezioni "400 g ℮" indica il peso stimato: nell'archivio diventa spesso una "e".
  const formato = pulisci(p.quantity, LIMITI.formato).replace(/(\d\s*(?:k?g|[cm]?l))\s*[e℮]$/i, '$1')
  const marca = typeof p.brands === 'string' ? p.brands.split(',')[0] : ''
  return { nome, marca: pulisci(marca, LIMITI.marca), categoria, formato, posto: CATALOGO.postoPer(nome, tag, categoria) }
}

/** Il codice deve essere già controllato. "Sconosciuto" solo se lo dice l'archivio, mai per un guasto. */
export async function chiediArchivio(codice: string, opzioni: { segnale?: AbortSignal; testate?: Record<string, string> } = {}): Promise<RispostaArchivio> {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${codice}.json?product_type=all&fields=${CAMPI}`, {
      ...(opzioni.segnale && { signal: opzioni.segnale }),
      ...(opzioni.testate && { headers: opzioni.testate }),
    })
    if (r.status === 429 || r.status === 503) return { esito: 'occupato' }
    if (!r.ok && r.status !== 404) return { esito: 'non_raggiungibile' }
    const dati: unknown = await r.json()
    if (!oggetto(dati)) return { esito: 'non_raggiungibile' }
    if (dati.status === 0) return { esito: 'sconosciuto' }
    if (!oggetto(dati.product)) return { esito: 'non_raggiungibile' }
    const prodotto = scheda(dati.product)
    return prodotto ? { esito: 'trovato', prodotto } : { esito: 'sconosciuto' }
  } catch {
    return { esito: 'non_raggiungibile' }
  }
}
