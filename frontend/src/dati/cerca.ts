import { z } from 'zod'
import { type Categoria, formaValida, POSTI } from '../dominio/categorie.ts'
import { codiceDelNegozio } from '../dominio/codice.ts'
import { chiediArchivio } from './archivio.ts'
import { supabase } from './supabase.ts'

const risposta = z.discriminatedUnion('esito', [
  z.object({
    esito: z.literal('trovato'),
    prodotto: z.object({
      nome: z.string().min(1),
      marca: z.string(),
      // Il server può conoscere categorie più nuove di questa versione dell'app: si conservano.
      categoria: z.string().nullable().transform((c): Categoria => (c !== null && formaValida(c) ? c : 'altro')),
      formato: z.string(),
      posto: z.enum(POSTI),
      /** Chi ha i dati: per "openfoodfacts" la licenza chiede di dirlo. */
      fonte: z.string(),
    }),
  }),
  z.object({ esito: z.literal('sconosciuto') }),
  z.object({ esito: z.literal('non_raggiungibile') }),
  z.object({ esito: z.literal('occupato') }),
  z.object({ esito: z.literal('da_cercare') }),
])
export type Ricerca = Exclude<z.output<typeof risposta>, { esito: 'occupato' | 'da_cercare' }>
export type Trovato = Extract<Ricerca, { esito: 'trovato' }>['prodotto']

const NON_RAGGIUNGIBILE = { esito: 'non_raggiungibile' } as const

export type Passo = 'catalogo' | 'archivio'

async function domanda(corpo: { codice: string; solo?: 'catalogo' }, segnale: AbortSignal) {
  const ricevuta = await supabase.functions.invoke<unknown>('cerca-prodotto', { body: corpo, signal: segnale })
  const r = risposta.safeParse(ricevuta.data)
  return r.success ? r.data : NON_RAGGIUNGIBILE
}

/** Due momenti, così chi aspetta sa dove si sta cercando: il catalogo risponde subito, l'archivio può metterci secondi. */
async function chiedi(codice: string, segnale: AbortSignal, onPasso: (p: Passo) => void): Promise<Ricerca> {
  onPasso('catalogo')
  let r = await domanda({ codice, solo: 'catalogo' }, segnale)
  if (r.esito === 'da_cercare') {
    if (segnale.aborted) return NON_RAGGIUNGIBILE
    onPasso('archivio')
    r = await domanda({ codice }, segnale)
  }
  if (r.esito === 'da_cercare') return NON_RAGGIUNGIBILE
  if (r.esito !== 'occupato') return r

  // L'archivio conta le letture per indirizzo: dal telefono può rispondere ancora. Questo risultato non entra nel catalogo.
  const diretta = await chiediArchivio(codice, { segnale })
  if (diretta.esito === 'occupato') return NON_RAGGIUNGIBILE
  return diretta.esito === 'trovato' ? { esito: 'trovato', prodotto: { ...diretta.prodotto, fonte: 'openfoodfacts' } } : diretta
}

/** Cerca un codice già controllato con normalizzaCodice. Risponde sempre, al più tardi dopo "attesa" millisecondi. */
export async function cercaProdotto(codice: string, { attesa = 8000, onPasso = () => undefined }: { attesa?: number; onPasso?: (p: Passo) => void } = {}): Promise<Ricerca> {
  if (codiceDelNegozio(codice)) return { esito: 'sconosciuto' }
  const segnale = AbortSignal.timeout(attesa)
  // Il segnale ferma le richieste, ma non il rinnovo dell'accesso che può precederle: per questo la gara.
  const scaduto = new Promise<Ricerca>((ok) => { segnale.addEventListener('abort', () => { ok(NON_RAGGIUNGIBILE) }, { once: true }) })
  return Promise.race([chiedi(codice, segnale, onPasso).catch(() => NON_RAGGIUNGIBILE), scaduto])
}
