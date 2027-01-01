import { useQuery } from '@tanstack/react-query'
import { CATALOGO, type Categoria } from '@/dominio/categorie.ts'
import { nomeVoce, voceCon, type VoceSpesa } from '@/dominio/spesa.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { interpretaSpesa, lettiOra, type StatoLettura, useStato } from './letture.ts'
import { correggi, richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

export type { VoceSpesa }
const CHIAVE = { queryKey: ['spesa'] }
const attesa = () => AbortSignal.timeout(15_000)
const COLONNE = 'id, nome, categoria, comprata'
const errore = (e: { code: string; message: string }, stato: number) => (e.code === 'PT409' ? new ErroreDati('lista', e) : erroreDati(e, stato))

/** La lista del proprio frigo, dalla voce più nuova. */
export async function leggiSpesa(): Promise<VoceSpesa[]> {
  const { data, error, status } = await supabase.from('spesa').select(COLONNE).order('creata_il', { ascending: false }).order('id').abortSignal(attesa()).retry(false)
  if (error) throw errore(error, status)
  return interpretaSpesa(data)
}

export interface Spesa extends StatoLettura { voci: readonly VoceSpesa[]; aggiornatoIl: number; riprova: () => void }
const NESSUNA: readonly VoceSpesa[] = []
/** Come i prodotti: si aggiorna tornando sull'app e ogni 60 secondi. */
export function useSpesa(): Spesa {
  const { utente } = useSessione()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: ['spesa', utente?.id], queryFn: leggiSpesa, enabled: utente !== null, refetchInterval: (q) => (q.state.data ? 60_000 : false), refetchOnWindowFocus: true,
  })
  return { voci: data ?? NESSUNA, ...useStato({ data, error, dataUpdatedAt, isFetching }), aggiornatoIl: dataUpdatedAt, riprova: () => { void refetch() } }
}

/** La si legge appena si entra, anche senza aprirla: al negozio, senza segnale, deve esserci. */
export function PreparaSpesa() {
  const { utente } = useSessione()
  useQuery({ queryKey: ['spesa', utente?.id], queryFn: leggiSpesa, enabled: utente !== null, refetchOnWindowFocus: true })
  return null
}

const inMemoria = () => richieste.getQueriesData<VoceSpesa[]>(CHIAVE).find(([, voci]) => voci)?.[1]

let inCorso = 0
/** Cambia subito ciò che si vede, poi scrive. Se la scrittura non riesce "torna" rimette le cose a posto. */
async function subito<T>(cambia: (prima: VoceSpesa[]) => VoceSpesa[], torna: (dopo: VoceSpesa[]) => VoceSpesa[], scrivi: () => Promise<T>): Promise<T> {
  inCorso++
  try {
    await richieste.cancelQueries(CHIAVE)
    correggi<VoceSpesa[]>('spesa', (prima) => prima && cambia(prima))
    return await scrivi()
  } catch (e) {
    correggi<VoceSpesa[]>('spesa', (prima) => prima && torna(prima))
    throw e
  } finally {
    // Rileggere mentre un'altra scrittura è in viaggio mostrerebbe la lista di prima.
    if (--inCorso === 0) void richieste.invalidateQueries(CHIAVE)
  }
}

type Aggiunta = 'aggiunta' | 'gia_in_lista'
const inArrivo = new Set<{ nome: string; esito: Promise<Aggiunta> }>()
/** Una voce già presa torna da prendere, senza una seconda riga. Se non riesce lancia ErroreDati. */
export async function aggiungiAllaSpesa(scritto: string, categoria?: Categoria): Promise<Aggiunta> {
  const nome = nomeVoce(scritto)
  // Un secondo tocco mentre la prima è in viaggio vale come il primo.
  const prima = voceCon([...inArrivo], nome)
  if (prima) return prima.esito
  const questa = { nome, esito: metti(nome, categoria) }
  inArrivo.add(questa)
  try { return await questa.esito } finally { inArrivo.delete(questa) }
}
async function metti(nome: string, categoria: Categoria | undefined): Promise<Aggiunta> {
  // La copia non basta: una voce che c'era ieri oggi può essere stata tolta, e andrebbe persa senza che nessuno lo dica.
  const gia = voceCon((lettiOra('spesa') ? inMemoria() : undefined) ?? await leggiSpesa(), nome)
  if (gia && !gia.comprata) return 'gia_in_lista'
  if (gia && await segna(gia.id, false)) return 'aggiunta'
  const nuova: VoceSpesa = { id: crypto.randomUUID(), nome, categoria: categoria ?? CATALOGO.indovina(nome), comprata: false }
  await subito((v) => [nuova, ...v.filter((x) => x.id !== gia?.id)], (v) => v.filter((x) => x.id !== nuova.id), async () => {
    const { error, status } = await supabase.from('spesa').insert(nuova).abortSignal(attesa())
    if (error) throw errore(error, status)
  })
  return 'aggiunta'
}

/** Le spunte della stessa voce vanno in fila: vale l'ultima. "Sul server" è l'ultima andata a buon fine. */
const file = new Map<string, { ultima: Promise<unknown>; quante: number; sulServer: boolean }>()
export async function segnaComprata(id: string, comprata: boolean): Promise<void> { await segna(id, comprata) }
/** Falso se intanto un altro l'ha tolta. */
async function segna(id: string, comprata: boolean): Promise<boolean> {
  const fila = file.get(id) ?? { ultima: Promise.resolve(), quante: 0, sulServer: inMemoria()?.find((v) => v.id === id)?.comprata ?? !comprata }
  file.set(id, fila)
  fila.quante++
  const metti = (si: boolean) => (voci: VoceSpesa[]) => voci.map((v) => (v.id === id ? { ...v, comprata: si } : v))
  const prima = fila.ultima
  const questa = subito(metti(comprata), (voci) => (fila.quante === 1 ? metti(fila.sulServer)(voci) : voci), async () => {
    await prima
    const { data, error, status } = await supabase.from('spesa').update({ comprata }).eq('id', id).select('id').abortSignal(attesa())
    if (error) throw errore(error, status)
    fila.sulServer = comprata
    return data.length > 0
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
    return interpretaSpesa(data)
  })
}

export async function rimetti(voci: readonly VoceSpesa[]): Promise<void> {
  const sue = new Set(voci.map((v) => v.id))
  await subito((v) => [...voci, ...v.filter((x) => !sue.has(x.id))], (v) => v.filter((x) => !sue.has(x.id)), async () => {
    const { error, status } = await supabase.from('spesa').upsert([...voci], { onConflict: 'id', ignoreDuplicates: true }).abortSignal(attesa())
    if (error) throw errore(error, status)
  })
}
