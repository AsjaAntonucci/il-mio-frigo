import { createClient } from '@supabase/supabase-js'
import { gestisci } from './gestisci.ts'

/** Supabase dà da solo indirizzo e chiavi. ORIGINI serve solo in locale (config.jsonc). */
function valore(nome: string): string {
  const v = Deno.env.get(nome)
  if (v === undefined) throw new Error(`Manca ${nome}`)
  return v
}
const chiavi = JSON.parse(valore('SUPABASE_SECRET_KEYS')) as { default: string }
const db = createClient(valore('SUPABASE_URL'), chiavi.default, { auth: { persistSession: false, autoRefreshToken: false } })
const origini = (Deno.env.get('ORIGINI') ?? 'https://asjaantonucci.github.io').split(',')

Deno.serve((richiesta) => gestisci(richiesta, { db, origini }))
