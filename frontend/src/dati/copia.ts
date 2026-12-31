/** Tutto ciò che la 4.0 scrive sul dispositivo comincia così. I dati della 3.1 ("frigo-v1") sono un'altra cosa. */
const PREFISSO = 'frigo4.'
/** La scrive e la cancella la libreria di Supabase. */
export const CHIAVE_SESSIONE = `${PREFISSO}sessione`
export const CHIAVE_BOZZA = `${PREFISSO}bozza`
/** L'invito aperto prima di avere un account. */
export const CHIAVE_INVITO = `${PREFISSO}invito`
/** Le scadenze già annunciate a questa persona. */
export const CHIAVE_AVVISI = `${PREFISSO}avvisi`

function bozzaDi(): unknown {
  try { return (JSON.parse(sessionStorage.getItem(CHIAVE_BOZZA) ?? 'null') as { utente?: unknown } | null)?.utente } catch { return undefined }
}
/**
 * Quando si esce o si cambia account: sul dispositivo non deve restare niente di chi c'era prima.
 * Con "salvo" resta la scheda che quella persona stava compilando: il suo accesso è scaduto, non è uscita lei.
 * Resta anche l'invito aperto: serve proprio a chi sta per entrare.
 */
export function cancellaCopiaLocale(salvo?: string) {
  const tieni = salvo !== undefined && bozzaDi() === salvo
  for (const archivio of [localStorage, sessionStorage]) {
    for (const chiave of Object.keys(archivio)) {
      if (chiave.startsWith(PREFISSO) && !chiave.startsWith(CHIAVE_SESSIONE) && !(tieni && chiave === CHIAVE_BOZZA) && !(salvo !== undefined && chiave === CHIAVE_INVITO)) archivio.removeItem(chiave)
    }
  }
}
