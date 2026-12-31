/** Tutto ciò che la 4.0 scrive sul dispositivo comincia così. I dati della 3.1 ("frigo-v1") sono un'altra cosa. */
const PREFISSO = 'frigo4.'
/** La scrive e la cancella la libreria di Supabase. */
export const CHIAVE_SESSIONE = `${PREFISSO}sessione`
export const CHIAVE_BOZZA = `${PREFISSO}bozza`
/** L'invito aperto prima di avere un account. */
export const CHIAVE_INVITO = `${PREFISSO}invito`
/** Le scadenze già annunciate a questa persona. */
export const CHIAVE_AVVISI = `${PREFISSO}avvisi`
/** Di chi sono i dati copiati su questo dispositivo. */
export const CHIAVE_UTENTE = `${PREFISSO}utente`
/** Su questo dispositivo si è già chiesto se copiare i dati della 3.1. Non dice di chi: resta anche all'uscita, o si chiederebbe a ogni accesso. */
export const CHIAVE_CHIESTO_31 = `${PREFISSO}chiesto31`
const COPIA = `${PREFISSO}copia.`

/**
 * L'ultima lettura riuscita, per consultare il frigo senza rete. Ogni copia dice di chi è e di quando.
 * Sta in localStorage, non in IndexedDB: all'uscita si cancella subito e per certo, anche chiudendo l'app un attimo dopo.
 */
export function salvaCopia(utente: string, nome: string, dati: unknown, quando: number) {
  // Una risposta in ritardo non deve lasciare niente di chi è appena uscito.
  if (localStorage.getItem(CHIAVE_UTENTE) !== utente) return
  try { localStorage.setItem(COPIA + nome, JSON.stringify({ utente, quando, dati })) } catch { /* Senza spazio resta la copia di prima, con la sua ora. */ }
}
/** null se non c'è, è illeggibile o è di un altro. */
export function leggiCopia(utente: string, nome: string): { dati: unknown; quando: number } | null {
  try {
    const c = JSON.parse(localStorage.getItem(COPIA + nome) ?? 'null') as { utente?: unknown; quando?: unknown; dati?: unknown } | null
    return c?.utente === utente && typeof c.quando === 'number' ? { dati: c.dati, quando: c.quando } : null
  } catch { return null }
}
/** Il frigo è un altro: ciò che si era copiato non vale più. */
export function cancellaCopia() {
  for (const chiave of Object.keys(localStorage)) if (chiave.startsWith(COPIA)) localStorage.removeItem(chiave)
}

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
      if (chiave.startsWith(PREFISSO) && !chiave.startsWith(CHIAVE_SESSIONE) && chiave !== CHIAVE_CHIESTO_31 && !(tieni && chiave === CHIAVE_BOZZA) && !(salvo !== undefined && chiave === CHIAVE_INVITO)) archivio.removeItem(chiave)
    }
  }
}
