import { z } from 'zod'
import type { Articolo } from '@/dominio/articolo.ts'
import { type CategoriaMia, POSTI } from '@/dominio/categorie.ts'
import { dataValida } from '@/dominio/date.ts'
import type { VoceSpesa } from '@/dominio/spesa.ts'
import { leggiCopia, salvaCopia } from './copia.ts'
import { ErroreDati } from './errori.ts'
import { useSenzaRete } from './rete.ts'
import { richieste } from './richieste.ts'

const con = <T>(schema: z.ZodType<T>) => (dati: unknown): T => {
  const r = schema.safeParse(dati)
  if (!r.success) throw new ErroreDati('server', r.error)
  return r.data
}
/** In lettura si controllano i tipi, non i limiti: un solo prodotto insolito non deve impedire di aprire il frigo. */
export const interpretaArticoli = con<Articolo[]>(z.array(z.object({
  id: z.string(),
  codice: z.string().nullable(),
  nome: z.string(),
  marca: z.string(),
  descrizione: z.string(),
  // Può essere di una versione più nuova dell'app: si conserva com'è, il catalogo la mostra come "Altro".
  categoria: z.string(),
  icona: z.string().nullable(),
  formato: z.string(),
  quantita: z.number(),
  posto: z.enum(POSTI),
  scadenza: z.string().refine(dataValida),
  stimata: z.boolean(),
  versione: z.number(),
  creato_da: z.string().nullable(),
  creato_il: z.string(),
  modificato_da: z.string().nullable(),
})))
export const interpretaSpesa = con<VoceSpesa[]>(z.array(z.object({ id: z.string(), nome: z.string(), categoria: z.string().nullable().transform((c) => c ?? 'altro'), comprata: z.boolean() })))
export const interpretaCategorie = con<CategoriaMia[]>(z.array(z.object({ chiave: z.string(), nome: z.string(), icona: z.string(), posto: z.enum(POSTI), giorni: z.number() })))

/** Ciò che si consulta senza rete. Il resto (persone, sprechi) non si copia: meno dati sul dispositivo. */
const COPIATE: Record<string, (dati: unknown) => unknown> = { articoli: interpretaArticoli, spesa: interpretaSpesa, categorie: interpretaCategorie }

// Solo le letture vere: ciò che si vede mentre il server deve ancora rispondere potrebbe non essere mai salvato.
richieste.getQueryCache().subscribe((e) => {
  if (e.type !== 'updated' || e.action.type !== 'success' || e.action.manual) return
  const [nome, utente] = e.query.queryKey as readonly unknown[]
  if (typeof nome === 'string' && typeof utente === 'string' && nome in COPIATE) salvaCopia(utente, nome, e.query.state.data, e.query.state.dataUpdatedAt)
})

const AVVIO = Date.now()
/** Letti dal server da quando l'app è aperta, non presi dalla copia. */
export const lettiOra = (nome: string): boolean => (richieste.getQueryCache().find({ queryKey: [nome], exact: false })?.state.dataUpdatedAt ?? 0) >= AVVIO
/** Aprendo l'app si vede subito l'ultima lettura riuscita; intanto si chiede quella nuova. */
export function caricaCopia(utente: string) {
  for (const [nome, interpreta] of Object.entries(COPIATE)) {
    const copia = leggiCopia(utente, nome)
    if (!copia || richieste.getQueryData([nome, utente]) !== undefined) continue
    try {
      // Se l'orologio è stato spostato indietro la copia non deve sembrare appena letta.
      richieste.setQueryData([nome, utente], interpreta(copia.dati), { updatedAt: Math.min(copia.quando, AVVIO - 1) })
    } catch { /* Di un'altra versione dell'app: come se non ci fosse. */ }
  }
}

export interface StatoLettura {
  /** "vecchio": si vede l'ultima lettura riuscita, quella nuova non c'è ancora. Senza errore sta arrivando. */
  stato: 'attesa' | 'errore' | 'pronto' | 'vecchio'
  errore: Error | null
}
const SENZA_RETE = new ErroreDati('rete')
export function useStato({ data, error, dataUpdatedAt, isFetching }: { data: unknown; error: Error | null; dataUpdatedAt: number; isFetching: boolean }): StatoLettura {
  // Con l'accesso scaduto Supabase ritenta per mezzo minuto prima di arrendersi: senza rete non si aspetta.
  const senzaRete = useSenzaRete(), errore = error ?? (senzaRete ? SENZA_RETE : null)
  if (data !== undefined) return { stato: errore || dataUpdatedAt < AVVIO ? 'vecchio' : 'pronto', errore }
  return senzaRete || (error && !isFetching) ? { stato: 'errore', errore } : { stato: 'attesa', errore: null }
}
