import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { cancellaCopia } from './copia.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { useStato } from './letture.ts'
import { richieste } from './richieste.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

const attesa = () => AbortSignal.timeout(15_000)
export const PERSONE_MASSIME = 10

export interface PersonaDelFrigo { id: string; nome: string; proprietario: boolean; io: boolean }
/** mio: chi sta guardando è il proprietario, quindi può invitare e rimuovere. */
export interface Frigorifero { nome: string; mio: boolean; persone: readonly PersonaDelFrigo[] }

/** PT403 vale anche per altro (account che non c'è più): di proprietario si parla solo quando lo dice il server. */
const errore = (e: { code: string; message: string }, stato: number) =>
  (e.code === 'PT403' && (e.message === 'solo_proprietario' || e.message === 'non_permesso') ? new ErroreDati('proprietario', e) : erroreDati(e, stato))
function leggi<T>(schema: z.ZodType<T>, r: { data: unknown; error: { code: string; message: string } | null; status: number }): T {
  if (r.error) throw errore(r.error, r.status)
  const letto = schema.safeParse(r.data)
  if (!letto.success) throw new ErroreDati('server', letto.error)
  return letto.data
}
const schemaFrigo = z.object({ nome: z.string() })
const schemaMembri = z.array(z.object({ utente: z.string(), ruolo: z.enum(['proprietario', 'membro']) }))
const schemaNomi = z.array(z.object({ utente: z.string(), nome: z.string() }))

/** Il frigo e chi c'è dentro: prima il proprietario, poi in ordine di arrivo. */
export async function leggiFrigorifero(io: string): Promise<Frigorifero> {
  const [f, m, p] = await Promise.all([
    supabase.from('frigorifero').select('nome').abortSignal(attesa()).retry(false).single(),
    supabase.from('membro').select('utente, ruolo').order('dal').order('utente').abortSignal(attesa()).retry(false),
    supabase.from('profilo').select('utente, nome').abortSignal(attesa()).retry(false),
  ])
  const nomi = new Map(leggi(schemaNomi, p).map((x) => [x.utente, x.nome]))
  const persone = leggi(schemaMembri, m).map((x) => ({ id: x.utente, nome: nomi.get(x.utente) ?? 'Senza nome', proprietario: x.ruolo === 'proprietario', io: x.utente === io }))
  return { nome: leggi(schemaFrigo, f).nome, mio: persone.some((x) => x.io && x.proprietario), persone: persone.sort((a, b) => Number(b.proprietario) - Number(a.proprietario)) }
}
/** "ogni": millisecondi tra una lettura e l'altra. Più spesso mentre si aspetta che qualcuno entri. */
export function useFrigorifero(ogni = 60_000) {
  const { utente } = useSessione()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: ['frigorifero', utente?.id], queryFn: () => leggiFrigorifero(utente?.id ?? ''), enabled: utente !== null,
    refetchInterval: (q) => (q.state.data ? ogni : false), refetchOnWindowFocus: true,
  })
  return { frigo: data, errore: useStato({ data, error, dataUpdatedAt, isFetching }).errore, riprova: () => { void refetch() } }
}
const rileggi = () => { void richieste.invalidateQueries({ queryKey: ['frigorifero'] }) }

export async function rinominaFrigorifero(nome: string): Promise<void> {
  // Il database lascia toccare solo il proprio; un filtro serve comunque, senza rifiuta la modifica.
  const r = await supabase.from('frigorifero').update({ nome }).neq('nome', '').select('nome').abortSignal(attesa())
  rileggi()
  if (leggi(z.array(schemaFrigo), r).length === 0) throw new ErroreDati('proprietario')
}
/** Il nome sta in due posti: nel profilo lo leggono gli altri, nell'account lo legge l'app. */
export async function rinominaPersona(nome: string): Promise<void> {
  leggi(z.array(schemaFrigo), await supabase.from('profilo').update({ nome }).eq('utente', await mioId()).select('nome').abortSignal(attesa()))
  rileggi()
  const { error } = await supabase.auth.updateUser({ data: { nome } })
  if (error) throw error
}
async function mioId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session?.user.id ?? ''
}

// Inviti -----------------------------------------------------------------------------------------------------
const schemaInvito = z.object({ codice: z.string(), scade: z.string() })
export type Invito = z.output<typeof schemaInvito>
export const creaInvito = async (): Promise<Invito> => leggi(schemaInvito, await supabase.rpc('crea_invito').abortSignal(attesa()))
export const linkInvito = (codice: string) => `${location.origin}${import.meta.env.BASE_URL}#/invito/${codice}`

const schemaAnteprima = z.union([
  z.object({ esito: z.literal('scaduto') }),
  z.object({ esito: z.enum(['ok', 'gia_membro', 'pieno']), frigorifero: z.string(), proprietario: z.string(), miei_prodotti: z.number(), porto_via: z.boolean() })
    .transform((x) => ({ esito: x.esito, frigorifero: x.frigorifero, proprietario: x.proprietario, prodotti: x.miei_prodotti, solo: x.porto_via })),
])
/** prodotti: quanti ne ha chi guarda. solo: nel suo frigo non c'è nessun altro, quindi può portarli via. */
export type Anteprima = z.output<typeof schemaAnteprima>
export const guardaInvito = async (codice: string): Promise<Anteprima> => leggi(schemaAnteprima, await supabase.rpc('anteprima_invito', { p_codice: codice }).abortSignal(attesa()))

const schemaIngresso = z.object({ esito: z.enum(['ok', 'scaduto', 'gia_membro', 'pieno', 'troppi_prodotti']) })
export type Ingresso = z.output<typeof schemaIngresso>['esito']
export async function entraNelFrigo(codice: string, porta: boolean): Promise<Ingresso> {
  const prova = async () => leggi(schemaIngresso, await supabase.rpc('accetta_invito', { p_codice: codice, p_porta: porta }).abortSignal(attesa())).esito
  const esito = await conRitento<Ingresso>(prova, 'gia_membro')
  // Già dentro: forse ci si è entrati con un tocco di cui si sono perse le risposte.
  if (esito === 'ok' || esito === 'gia_membro') cambiatoFrigo()
  return esito
}
/** Forse si è persa solo la risposta: si ritenta una volta. "giaFatto" è ciò che risponde il server se il primo tentativo era riuscito. */
async function conRitento<T extends string>(prova: () => Promise<T>, giaFatto: T): Promise<T | 'ok'> {
  try { return await prova() } catch (e) {
    if (!(e instanceof ErroreDati) || e.tipo !== 'rete') throw e
    const esito = await prova()
    return esito === giaFatto ? 'ok' : esito
  }
}

// Persone ----------------------------------------------------------------------------------------------------
export async function rimuoviPersona(id: string): Promise<void> {
  const prova = async () => leggi(z.object({ esito: z.enum(['ok', 'non_c_e']) }), await supabase.rpc('rimuovi_membro', { p_utente: id }).abortSignal(attesa())).esito
  try {
    if (await conRitento(prova, 'non_c_e') === 'non_c_e') throw new ErroreDati('uscito')
  } finally { rileggi() }
}
/** "solo": non c'è nessun altro, quindi non si esce. */
export async function esciDalFrigo(): Promise<'ok' | 'solo'> {
  const prova = async () => leggi(z.object({ esito: z.enum(['ok', 'solo']) }), await supabase.rpc('esci_dal_frigorifero').abortSignal(attesa())).esito
  const esito = await conRitento(prova, 'solo')
  // Anche con "solo": se ci si credeva in compagnia, ciò che si vede è vecchio.
  cambiatoFrigo()
  return esito
}
/** Tutto ciò che si vede era dell'altro frigo, e anche ciò che si era copiato. */
const cambiatoFrigo = () => { cancellaCopia(); void richieste.resetQueries() }

/** Un file che si apre con qualunque programma di testo. */
export const leggiMieiDati = async (): Promise<string> => JSON.stringify(leggi(z.record(z.string(), z.unknown()), await supabase.rpc('miei_dati').abortSignal(attesa())), null, 2)
