import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { CATALOGO, type Categoria } from '@/dominio/categorie.ts'
import { nomeVoce, voceCon, type VoceSpesa } from '@/dominio/spesa.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

export type { VoceSpesa }
const CHIAVE = { queryKey: ['spesa'] }
const attesa = () => AbortSignal.timeout(15_000)
const COLONNE = 'id, nome, categoria, comprata'
const schema = z.array(z.object({ id: z.string(), nome: z.string(), categoria: z.string().nullable().transform((c) => c ?? 'altro'), comprata: z.boolean() }))
function interpreta(dati: unknown): VoceSpesa[] {
  const r = schema.safeParse(dati)
  if (!r.success) throw new ErroreDati('server', r.error)
  return r.data
}
const errore = (e: { code: string; message: string }, stato: number) => (e.code === 'PT409' ? new ErroreDati('lista', e) : erroreDati(e, stato))

/** La lista del proprio frigo, dalla voce più nuova. */
export async function leggiSpesa(): Promise<VoceSpesa[]> {
  const { data, error, status } = await supabase.from('spesa').select(COLONNE).order('creata_il', { ascending: false }).order('id').abortSignal(attesa()).retry(false)
  if (error) throw errore(error, status)
  return interpreta(data)
}

export interface Spesa { voci: readonly VoceSpesa[]; stato: 'attesa' | 'errore' | 'pronto' | 'vecchio'; aggiornatoIl: number; errore: Error | null; riprova: () => void }
const NESSUNA: readonly VoceSpesa[] = []
/** Come i prodotti: si aggiorna tornando sull'app e ogni 60 secondi. */
export function useSpesa(): Spesa {
  const { utente } = useSessione()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: ['spesa', utente?.id], queryFn: leggiSpesa, enabled: utente !== null, refetchInterval: (q) => (q.state.data ? 60_000 : false), refetchOnWindowFocus: true,
  })
  const stato = data ? (error ? 'vecchio' : 'pronto') : error && !isFetching ? 'errore' : 'attesa'
  return { voci: data ?? NESSUNA, stato, aggiornatoIl: dataUpdatedAt, errore: error, riprova: () => { void refetch() } }
}

const inMemoria = () => richieste.getQueriesData<VoceSpesa[]>(CHIAVE).find(([, voci]) => voci)?.[1]
const correggi = (come: (prima: VoceSpesa[]) => VoceSpesa[]) => { richieste.setQueriesData<VoceSpesa[]>(CHIAVE, (prima) => prima && come(prima)) }

let inCorso = 0
/** Cambia subito ciò che si vede, poi scrive. Se la scrittura non riesce "torna" rimette le cose a posto. */
async function subito<T>(cambia: (prima: VoceSpesa[]) => VoceSpesa[], torna: (dopo: VoceSpesa[]) => VoceSpesa[], scrivi: () => Promise<T>): Promise<T> {
  inCorso++
  try {
    await richieste.cancelQueries(CHIAVE)
    correggi(cambia)
    return await scrivi()
  } catch (e) {
    correggi(torna)
    throw e
  } finally {
    // Rileggere mentre un'altra scrittura è in viaggio mostrerebbe la lista di prima.
    if (--inCorso === 0) void richieste.invalidateQueries(CHIAVE)
  }
}

/** Una voce già presa torna da prendere, senza una seconda riga. Se non riesce lancia ErroreDati. */
export async function aggiungiAllaSpesa(scritto: string, categoria?: Categoria): Promise<'aggiunta' | 'gia_in_lista'> {
  const nome = nomeVoce(scritto)
  const gia = voceCon(inMemoria() ?? await leggiSpesa(), nome)
  if (gia && !gia.comprata) return 'gia_in_lista'
  if (gia) { await segnaComprata(gia.id, false); return 'aggiunta' }
  const nuova: VoceSpesa = { id: crypto.randomUUID(), nome, categoria: categoria ?? CATALOGO.indovina(nome), comprata: false }
  await subito((v) => [nuova, ...v], (v) => v.filter((x) => x.id !== nuova.id), async () => {
    const { error, status } = await supabase.from('spesa').insert(nuova).abortSignal(attesa())
    if (error) throw errore(error, status)
  })
  return 'aggiunta'
}

/** Le spunte della stessa voce vanno in fila: vale l'ultima. "Sul server" è l'ultima andata a buon fine. */
const file = new Map<string, { ultima: Promise<void>; quante: number; sulServer: boolean }>()
export async function segnaComprata(id: string, comprata: boolean): Promise<void> {
  const fila = file.get(id) ?? { ultima: Promise.resolve(), quante: 0, sulServer: inMemoria()?.find((v) => v.id === id)?.comprata ?? !comprata }
  file.set(id, fila)
  fila.quante++
  const metti = (si: boolean) => (voci: VoceSpesa[]) => voci.map((v) => (v.id === id ? { ...v, comprata: si } : v))
  const prima = fila.ultima
  const questa = subito(metti(comprata), (voci) => (fila.quante === 1 ? metti(fila.sulServer)(voci) : voci), async () => {
    await prima
    const { error, status } = await supabase.from('spesa').update({ comprata }).eq('id', id).abortSignal(attesa())
    if (error) throw errore(error, status)
    fila.sulServer = comprata
  }).finally(() => { if (--fila.quante === 0) file.delete(id) })
  fila.ultima = questa.catch(() => undefined)
  return questa
}

/** Torna ciò che ha tolto, per poterlo rimettere. */
export async function togliComprate(): Promise<VoceSpesa[]> {
  await Promise.all(Array.from(file.values(), (f) => f.ultima))
  const prese = (inMemoria() ?? []).filter((v) => v.comprata)
  return subito((v) => v.filter((x) => !x.comprata), (v) => [...v, ...prese], async () => {
    const { data, error, status } = await supabase.from('spesa').delete().eq('comprata', true).select(COLONNE).abortSignal(attesa())
    if (error) throw errore(error, status)
    return interpreta(data)
  })
}

export async function rimetti(voci: readonly VoceSpesa[]): Promise<void> {
  const sue = new Set(voci.map((v) => v.id))
  await subito((v) => [...voci, ...v.filter((x) => !sue.has(x.id))], (v) => v.filter((x) => !sue.has(x.id)), async () => {
    const { error, status } = await supabase.from('spesa').upsert([...voci], { onConflict: 'id', ignoreDuplicates: true }).abortSignal(attesa())
    if (error) throw errore(error, status)
  })
}
