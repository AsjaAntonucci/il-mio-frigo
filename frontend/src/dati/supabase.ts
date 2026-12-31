import { createClient } from '@supabase/supabase-js'
import { CHIAVE_SESSIONE } from './copia.ts'

/** Indirizzo e chiave pubblica arrivano da .env (Supabase locale) o .env.production (quello vero). */
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_CHIAVE, {
  auth: {
    storageKey: CHIAVE_SESSIONE,
    // I collegamenti delle email si leggono solo quando la persona tocca il pulsante.
    detectSessionInUrl: false,
  },
})

// Se senza rete non riesce a rinnovare l'accesso, Supabase per un minuto ripete quell'errore senza riprovare: anche a rete tornata.
// Non c'è un comando per farglielo dimenticare; se in una versione nuova il campo cambia nome lo dice rete.test.tsx.
window.addEventListener('online', () => { Reflect.set(supabase.auth, 'lastRefreshFailure', null) })
