/* Elimina l'account di chi chiama. Profilo, frigo e ruoli li sistema il database (privato.dopo_uscita). Senza Deno, così si prova anche da Node. */
import { type Ambiente, conUtente } from '../_shared/utente.ts'

const RICHIESTE_AL_MINUTO = 60
const MASSIMO = 5 * 60

/**
 * Chi trova un telefono già aperto non deve poter eliminare l'account: serve la password scritta da poco.
 * "amr" dice come e quando si è entrati, e resta quello anche se il gettone si rinnova.
 * Il gettone va già verificato: qui si legge soltanto.
 */
export function accessoRecente(gettone: string, adesso: number): boolean {
  try {
    const { amr } = JSON.parse(atob((gettone.split('.')[1] ?? '').replaceAll('-', '+').replaceAll('_', '/'))) as { amr?: unknown }
    return Array.isArray(amr) && amr.some((modo: unknown) => {
      const { method, timestamp } = Object(modo) as { method?: unknown; timestamp?: unknown }
      return method === 'password' && typeof timestamp === 'number' && adesso / 1000 - timestamp < MASSIMO
    })
  } catch {
    return false
  }
}

export const gestisci = (richiesta: Request, { adesso = Date.now, ...ambiente }: Ambiente & { adesso?: () => number }): Promise<Response> =>
  conUtente(richiesta, ambiente, RICHIESTE_AL_MINUTO, async (_corpo, { id, gettone }) => {
    if (!accessoRecente(gettone, adesso())) return { esito: 'accesso_vecchio' }
    const elimina = () => ambiente.db.auth.admin.deleteUser(id)
    let { error } = await elimina()
    // Un ingresso nello stesso momento può far annullare l'eliminazione (blocco reciproco): al secondo colpo passa.
    if (error && error.code !== 'user_not_found') ({ error } = await elimina())
    // Due richieste insieme: la seconda non lo trova più, ed è ciò che voleva.
    if (error && error.code !== 'user_not_found') throw new Error(error.code ?? 'eliminazione')
    return { esito: 'ok' }
  })
