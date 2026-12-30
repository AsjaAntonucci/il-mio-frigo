import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useMemo } from 'react'
import { z } from 'zod'
import { CATALOGO, type Categoria, type CategoriaMia, creaCatalogo, POSTI } from '@/dominio/categorie.ts'
import { ContestoCatalogo } from './catalogo.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

const OGNI = 60_000
const attesa = () => AbortSignal.timeout(15_000)
const schema = z.array(z.object({ chiave: z.string(), nome: z.string(), icona: z.string(), posto: z.enum(POSTI), giorni: z.number() }))

/** Le categorie create in questo frigo. */
export async function leggiCategorie(): Promise<CategoriaMia[]> {
  const { data, error, status } = await supabase.from('categoria').select('chiave, nome, icona, posto, giorni').order('nome').abortSignal(attesa()).retry(false)
  if (error) throw erroreDati(error, status)
  const r = schema.safeParse(data)
  if (!r.success) throw new ErroreDati('server', r.error)
  return r.data
}

const useLettura = () => {
  const { utente } = useSessione()
  return useQuery({ queryKey: ['categorie', utente?.id], queryFn: leggiCategorie, enabled: utente !== null, refetchInterval: OGNI, refetchOnWindowFocus: true })
}
const NESSUNA: readonly CategoriaMia[] = []
/** Solo quelle create nel frigo, per rinominarle ed eliminarle. */
export function useCategorieMie(): { mie: readonly CategoriaMia[]; stato: 'attesa' | 'errore' | 'pronto'; errore: Error | null; riprova: () => void } {
  const { data, error, isFetching, refetch } = useLettura()
  return { mie: data ?? NESSUNA, stato: data ? 'pronto' : error && !isFetching ? 'errore' : 'attesa', errore: error, riprova: () => { void refetch() } }
}

export function ProviderCategorie({ children }: { children: ReactNode }) {
  const { data } = useLettura()
  const catalogo = useMemo(() => (data && data.length > 0 ? creaCatalogo(data) : CATALOGO), [data])
  return <ContestoCatalogo value={catalogo}>{children}</ContestoCatalogo>
}

const correggi = (come: (prima: CategoriaMia[]) => CategoriaMia[]) => {
  richieste.setQueriesData<CategoriaMia[]>({ queryKey: ['categorie'] }, (prima) => come(prima ?? []))
  void richieste.invalidateQueries({ queryKey: ['categorie'] })
}
const chiaveNuova = (): Categoria => `mia${Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => 'abcdefghijklmnopqrstuvwxyz'.charAt(n % 26)).join('')}`

/** Se una con lo stesso nome c'è già (risposta persa, o creata adesso da un altro telefono) torna quella. */
export async function creaCategoria(c: Omit<CategoriaMia, 'chiave'>): Promise<Categoria> {
  const nuova = { chiave: chiaveNuova(), ...c }
  const { error, status } = await supabase.from('categoria').insert(nuova).abortSignal(attesa())
  if (error?.code === '23505') {
    const tutte = await leggiCategorie(), gia = tutte.find((x) => x.nome.toLowerCase() === c.nome.toLowerCase())
    if (!gia) throw new ErroreDati('server', error)
    correggi(() => tutte)
    return gia.chiave
  }
  if (error) throw error.code === 'PT409' ? new ErroreDati('categorie', error) : erroreDati(error, status)
  // Subito nell'elenco: la si usa mentre la lettura nuova è ancora in viaggio.
  correggi((prima) => [...prima, nuova])
  return nuova.chiave
}

export async function rinominaCategoria(chiave: Categoria, nome: string): Promise<void> {
  const { data, error, status } = await supabase.from('categoria').update({ nome }).eq('chiave', chiave).select('chiave').abortSignal(attesa())
  if (error) throw error.code === '23505' ? new ErroreDati('doppia', error) : erroreDati(error, status)
  if (data.length === 0) {
    correggi((prima) => prima.filter((x) => x.chiave !== chiave))
    throw new ErroreDati('tolta')
  }
  correggi((prima) => prima.map((x) => (x.chiave === chiave ? { ...x, nome } : x)))
}

/** I prodotti che la usano passano ad "Altro". */
export async function eliminaCategoria(chiave: Categoria): Promise<{ prodotti: number }> {
  const r = await supabase.rpc('elimina_categoria', { p_chiave: chiave }).abortSignal(attesa())
  if (r.error) throw erroreDati(r.error, r.status)
  correggi((prima) => prima.filter((x) => x.chiave !== chiave))
  void richieste.invalidateQueries({ queryKey: ['articoli'] })
  return z.object({ prodotti: z.number() }).parse(r.data)
}
