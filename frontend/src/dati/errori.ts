import { type AuthError, isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'

const FRASI: Record<string, string> = {
  invalid_credentials: 'Email o password non corrette.',
  over_request_rate_limit: 'Troppi tentativi. Aspetta qualche minuto e riprova.',
  over_email_send_rate_limit: 'Troppi tentativi. Aspetta qualche minuto e riprova.',
  captcha_failed: 'Il controllo anti-bot non è riuscito. Riprova.',
  weak_password: "Questa password è troppo facile da indovinare. Scegline un'altra.",
  same_password: 'Scegli una password diversa da quella di prima.',
  otp_expired: 'Il collegamento è scaduto o è già stato usato.',
  email_address_invalid: "Questa email non è accettata. Controlla di averla scritta bene.",
}

const FRASI_DATI = {
  rete: 'Non riesco a collegarmi. Controlla la rete e riprova.',
  pieno: 'Il frigo è pieno: al massimo 1000 prodotti.',
  lista: 'La lista è piena: al massimo 300 voci.',
  insieme: 'Insieme sarebbero troppi: al massimo 1000 prodotti e 300 voci di spesa. Togli qualcosa dal frigo e riprova.',
  sparito: "Qualcuno l'ha già tolto dal frigo.",
  categorie: 'Hai già 200 categorie tue. Eliminane una da Profilo.',
  doppia: 'Hai già una categoria con questo nome.',
  tolta: "Qualcuno l'ha già eliminata.",
  proprietario: 'Può farlo solo il proprietario del frigo.',
  uscito: 'Questa persona non è più nel frigo.',
  server: 'Qualcosa non ha funzionato. Riprova tra poco.',
} as const

/** Lettura o scrittura non riuscita, con una frase già pronta per lo schermo. */
export class ErroreDati extends Error {
  override name = 'ErroreDati'
  readonly tipo: keyof typeof FRASI_DATI
  constructor(tipo: keyof typeof FRASI_DATI, causa?: unknown) {
    super(FRASI_DATI[tipo], { cause: causa })
    this.tipo = tipo
  }
}
/** Stato 0: la richiesta non ha mai avuto risposta. */
export const erroreDati = (errore: { code: string; message: string }, stato: number) =>
  new ErroreDati(stato === 0 ? 'rete' : errore.message === 'frigo_pieno' ? 'pieno' : 'server', errore)

/** Il testo del server è in inglese e per tecnici: non si mostra mai. */
export function messaggioErrore(errore: unknown): string {
  if (errore instanceof ErroreDati) return errore.message
  if (isAuthRetryableFetchError(errore)) return FRASI_DATI.rete
  return (isAuthError(errore) && errore.code !== undefined ? FRASI[errore.code] : undefined) ?? FRASI_DATI.server
}

/** Errori che il server dà solo per gli indirizzi iscritti: mostrarli direbbe a chiunque chi ha un account. */
export const svelaIscritto = (errore: AuthError | null): boolean =>
  errore?.code === 'over_email_send_rate_limit' || errore?.code === 'user_already_exists' || errore?.code === 'email_exists'
