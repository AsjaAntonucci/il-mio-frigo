import { useQuery } from '@tanstack/react-query'
import { type Articolo, type DatiArticolo, schemaArticolo } from '@/dominio/articolo.ts'
import { erroreDati } from './errori.ts'
import { interpretaArticoli, type StatoLettura, useStato } from './letture.ts'
import { richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

const OGNI = 60_000
const ATTESA_MASSIMA = 15_000
const COLONNE = 'id, codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata, versione, creato_da, creato_il, modificato_da'

/** I prodotti del proprio frigo: quali siano lo decide il database. */
export async function leggiArticoli(): Promise<Articolo[]> {
  const { data, error, status } = await supabase.from('articolo').select(COLONNE).order('scadenza').order('id').abortSignal(AbortSignal.timeout(ATTESA_MASSIMA)).retry(false)
  if (error) throw erroreDati(error, status)
  return interpretaArticoli(data)
}

async function leggiUno(id: string): Promise<Articolo | undefined> {
  const { data, error, status } = await supabase.from('articolo').select(COLONNE).eq('id', id).abortSignal(AbortSignal.timeout(ATTESA_MASSIMA)).retry(false)
  if (error) throw erroreDati(error, status)
  return interpretaArticoli(data)[0]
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

export interface Articoli extends StatoLettura {
  articoli: readonly Articolo[]
  aggiornatoIl: number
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
  return { articoli: data ?? NESSUNO, ...useStato({ data, error, dataUpdatedAt, isFetching }), aggiornatoIl: dataUpdatedAt, riprova: () => { void refetch() } }
}
