import { FunctionsFetchError } from '@supabase/supabase-js'
import { z } from 'zod'
import { ErroreDati } from './errori.ts'
import { esci } from './sessione.tsx'
import { supabase } from './supabase.ts'

/** Rifà l'accesso su questo dispositivo: serve anche al server per fidarsi di chi chiede. */
export async function verificaPassword(email: string, password: string, captchaToken: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
  if (error) throw error
}

export async function cambiaPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
  // La password è già cambiata: se gli altri dispositivi non si chiudono non si torna indietro.
  await supabase.auth.signOut({ scope: 'others' }).catch(() => null)
}

const schemaEliminazione = z.object({ esito: z.enum(['ok', 'accesso_vecchio']) })

export async function eliminaAccount(): Promise<'ok' | 'accesso_vecchio'> {
  const risposta = await supabase.functions.invoke<unknown>('elimina-account', { method: 'POST', signal: AbortSignal.timeout(20_000) })
  const errore: unknown = risposta.error
  const letto = schemaEliminazione.safeParse(risposta.data)
  let esito: 'ok' | 'accesso_vecchio'
  if (!errore && letto.success) esito = letto.data.esito
  else {
    // Forse si è persa solo la risposta: se l'account non c'è più, è andata.
    const controllo = await supabase.auth.getUser()
    if (controllo.error?.code !== 'user_not_found') throw new ErroreDati(errore instanceof FunctionsFetchError ? 'rete' : 'server', errore ?? letto.error)
    esito = 'ok'
  }
  if (esito === 'ok') await esci('qui')
  return esito
}
