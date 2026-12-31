import { z } from 'zod'
import { CHIAVE_INVITO } from './copia.ts'

/** Quanto vale un invito, come sul server. */
const DURATA = 24 * 60 * 60 * 1000
const schema = z.object({ codice: z.string().regex(/^[0-9a-f]{64}$/), quando: z.number() })

/** Chi apre un invito senza account lo ritrova dopo l'iscrizione, anche se la conferma si apre in un'altra scheda. */
export function ricordaInvito(codice: string, adesso = Date.now()) {
  const invito = schema.safeParse({ codice, quando: adesso })
  try { if (invito.success) localStorage.setItem(CHIAVE_INVITO, JSON.stringify(invito.data)) } catch { /* Spazio finito o vietato: il link si può riaprire. */ }
}
export const dimenticaInvito = () => { localStorage.removeItem(CHIAVE_INVITO) }

/** Dove andare appena entrati: all'invito in sospeso, se c'è, altrimenti dove si voleva andare. */
export function dopoAccesso(da?: unknown, adesso = Date.now()): string {
  try {
    const r = schema.safeParse(JSON.parse(localStorage.getItem(CHIAVE_INVITO) ?? 'null'))
    if (r.success && adesso - r.data.quando < DURATA) return `/invito/${r.data.codice}`
  } catch { /* Memoria rovinata: come se non ci fosse. */ }
  dimenticaInvito()
  return typeof da === 'string' ? da : '/'
}
