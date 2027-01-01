/// <reference types="vite/client" />

interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_CHIAVE: string
  /** "si" quando l'archivio con gli account è pronto. */
  readonly VITE_ACCOUNT: string
  /** Vuota: controllo anti-bot spento. */
  readonly VITE_TURNSTILE_CHIAVE: string
  /** Chi gestisce i dati e l'email a cui scrivergli, per la pagina Privacy. */
  readonly VITE_TITOLARE: string
  readonly VITE_CONTATTO: string
}
