import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

/** Supabase acceso su questo computer con "npx supabase start". Le prove non conoscono altri indirizzi. */
export const SUPABASE = 'http://127.0.0.1:54321'
/** Chiave pubblica che Supabase usa in locale, uguale su ogni computer. */
export const CHIAVE = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
/** Gettone di prova di Cloudflare. */
export const ANTI_BOT = 'XXXX.DUMMY.TOKEN.XXXX'
const SENZA_MEMORIA = { auth: { persistSession: false, autoRefreshToken: false } }

let servizio: SupabaseClient | undefined
/** La chiave di servizio locale si chiede ogni volta a Supabase: non sta scritta da nessuna parte. */
export function amministratore(): SupabaseClient {
  if (servizio !== undefined) return servizio
  const stato = execSync('npx supabase status -o env', { cwd: '..', stdio: ['ignore', 'pipe', 'ignore'] }).toString()
  const segreta = /^SECRET_KEY="(.+)"$/m.exec(stato)?.[1]
  if (segreta === undefined) throw new Error('Supabase locale è spento: npx supabase start')
  servizio = createClient(SUPABASE, segreta, SENZA_MEMORIA)
  return servizio
}

export interface Persona { nome: string; email: string; password: string }
export const persona = (nome = 'Anna'): Persona => ({ nome, email: `prova-${randomUUID()}@example.com`, password: `Prova-${randomUUID()}` })

/** Account già confermato, senza passare dalle email. */
export async function creaAccount(p: Persona = persona()): Promise<Persona> {
  const { error } = await amministratore().auth.admin.createUser({ email: p.email, password: p.password, email_confirm: true, user_metadata: { nome: p.nome } })
  if (error) throw error
  return p
}

/** Un altro dispositivo della stessa persona, senza schermo. */
export async function dispositivo(p: Persona): Promise<{ db: SupabaseClient; sessione: Session }> {
  const db = createClient(SUPABASE, CHIAVE, SENZA_MEMORIA)
  const { data, error } = await db.auth.signInWithPassword({ email: p.email, password: p.password, options: { captchaToken: ANTI_BOT } })
  if (error) throw error
  return { db, sessione: data.session }
}

export interface Riga { id: string; nome: string; marca: string; categoria: string; posto: string; quantita: number; scadenza: string; stimata: boolean }
export const riga = (dati: Partial<Riga> & Pick<Riga, 'nome' | 'scadenza'>): Riga => ({ id: randomUUID(), marca: '', categoria: 'altro', posto: 'frigo', quantita: 1, stimata: false, ...dati })

export async function metti(db: SupabaseClient, righe: readonly Riga[]) {
  const { error } = await db.from('articolo').insert(righe)
  if (error) throw error
}

/** "Ospite" entra nel frigo di "padrone". */
export async function insieme(padrone: SupabaseClient, ospite: SupabaseClient) {
  const invito = await padrone.rpc('crea_invito')
  if (invito.error) throw invito.error
  const { error } = await ospite.rpc('accetta_invito', { p_codice: (invito.data as { codice: string }).codice, p_porta: false })
  if (error) throw error
}
