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
