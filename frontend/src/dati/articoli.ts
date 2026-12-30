import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { type Articolo, type DatiArticolo, schemaArticolo } from '@/dominio/articolo.ts'
import { POSTI } from '@/dominio/categorie.ts'
import { dataValida } from '@/dominio/date.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

const OGNI = 60_000
const ATTESA_MASSIMA = 15_000
const COLONNE = 'id, codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata, versione, creato_da, creato_il, modificato_da'

/** In lettura si controllano i tipi, non i limiti: un solo prodotto insolito non deve impedire di aprire il frigo. */
const schemaRiga = z.object({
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
})

const interpreta = (dati: unknown): Articolo[] => {
  const r = z.array(schemaRiga).safeParse(dati)
  if (!r.success) throw new ErroreDati('server', r.error)
  return r.data
}

/** I prodotti del proprio frigo: quali siano lo decide il database. */
export async function leggiArticoli(): Promise<Articolo[]> {
  const { data, error, status } = await supabase.from('articolo').select(COLONNE).order('scadenza').order('id').abortSignal(AbortSignal.timeout(ATTESA_MASSIMA)).retry(false)
  if (error) throw erroreDati(error, status)
  return interpreta(data)
}

async function leggiUno(id: string): Promise<Articolo | undefined> {
  const { data, error, status } = await supabase.from('articolo').select(COLONNE).eq('id', id).abortSignal(AbortSignal.timeout(ATTESA_MASSIMA)).retry(false)
  if (error) throw erroreDati(error, status)
  return interpreta(data)[0]
}

export type EsitoSalvataggio = { esito: 'ok' } | { esito: 'conflitto'; attuale: Articolo } | { esito: 'eliminato' }

/**
 * Senza versione il prodotto è nuovo; con la versione è una modifica a quella che si vedeva.
 * Si può ripetere dopo una risposta persa: non crea doppioni e non segnala conflitti con sé stessi.
 * Se la scrittura non riesce lancia ErroreDati.
 */
export async function salvaArticolo(articolo: DatiArticolo & { id: string }, versione?: number): Promise<EsitoSalvataggio> {
  const dati = schemaArticolo.parse(articolo)
  const esito = await scrivi(articolo.id, dati, versione)
  void richieste.invalidateQueries({ queryKey: ['articoli'] })
  return esito
}

async function scrivi(id: string, dati: DatiArticolo, versione: number | undefined): Promise<EsitoSalvataggio> {
  if (versione === undefined) {
    const { error, status } = await supabase.from('articolo').insert({ id, ...dati }).abortSignal(AbortSignal.timeout(ATTESA_MASSIMA))
    if (!error) return { esito: 'ok' }
    // Già salvato da un tentativo precedente: da qui in poi è una modifica alla prima versione.
    if (error.code !== '23505') throw erroreDati(error, status)
  }
  const { data, error, status } = await supabase.from('articolo').update(dati).eq('id', id).eq('versione', versione ?? 1).select('id').abortSignal(AbortSignal.timeout(ATTESA_MASSIMA))
  if (error) throw erroreDati(error, status)
  if (data.length > 0) return { esito: 'ok' }
  const attuale = await leggiUno(id)
  if (!attuale) return { esito: 'eliminato' }
  const uguale = (Object.keys(dati) as (keyof DatiArticolo)[]).every((k) => dati[k] === attuale[k])
  return uguale ? { esito: 'ok' } : { esito: 'conflitto', attuale }
}

/** Il nome di chi l'ha aggiunto o cambiato. null se non si sa: ha lasciato il frigo, o manca la rete. */
export async function nomeDi(persona: string | null): Promise<string | null> {
  if (persona === null) return null
  const { data } = await supabase.from('profilo').select('nome').eq('utente', persona).abortSignal(AbortSignal.timeout(5000)).maybeSingle<{ nome: string }>()
  return data?.nome ?? null
}

export interface Articoli {
  articoli: readonly Articolo[]
  /** "vecchio": si vede l'ultima lettura riuscita, quella nuova no. */
  stato: 'attesa' | 'errore' | 'pronto' | 'vecchio'
  aggiornatoIl: number
  errore: Error | null
  riprova: () => void
}
const NESSUNO: readonly Articolo[] = []

/** Si aggiorna quando si torna sull'app e ogni 60 secondi, solo se è visibile. */
export function useArticoli(): Articoli {
  const { utente } = useSessione()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: ['articoli', utente?.id],
    queryFn: leggiArticoli,
    enabled: utente !== null,
    refetchInterval: (q) => (q.state.data ? OGNI : false),
    refetchOnWindowFocus: true,
  })
  const stato = data ? (error ? 'vecchio' : 'pronto') : error && !isFetching ? 'errore' : 'attesa'
  return { articoli: data ?? NESSUNO, stato, aggiornatoIl: dataUpdatedAt, errore: error, riprova: () => { void refetch() } }
}
