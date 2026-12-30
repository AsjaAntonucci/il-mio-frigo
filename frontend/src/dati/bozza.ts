import { z } from 'zod'
import type { Bozza } from '@/dominio/bozza.ts'
import { POSTI } from '@/dominio/categorie.ts'
import { dataValida } from '@/dominio/date.ts'
import { CHIAVE_BOZZA } from './copia.ts'

const schema = z.object({
  utente: z.string(),
  bozza: z.object({
    id: z.uuid(),
    codice: z.string().nullable(),
    dati: z.object({
      nome: z.string(), marca: z.string(), descrizione: z.string(), categoria: z.string(), icona: z.string().nullable(), formato: z.string(),
      quantita: z.number(), posto: z.enum(POSTI), scadenza: z.string().refine(dataValida).nullable(), stimata: z.boolean(),
    }),
    aMano: z.array(z.enum(['categoria', 'posto'])),
    fonte: z.string(),
  }),
})

/** La scheda lasciata a metà, finché questa pagina resta aperta. La riprende solo chi l'ha scritta, con lo stesso codice (null: scritta a mano). */
export function leggiBozza(codice: string | null, utente: string): Bozza | null {
  try {
    const r = schema.safeParse(JSON.parse(sessionStorage.getItem(CHIAVE_BOZZA) ?? 'null'))
    return r.success && r.data.utente === utente && r.data.bozza.codice === codice ? r.data.bozza : null
  } catch {
    return null
  }
}
export function salvaBozza(bozza: Bozza, utente: string) {
  try { sessionStorage.setItem(CHIAVE_BOZZA, JSON.stringify({ utente, bozza })) } catch { /* Spazio finito o vietato: si compila lo stesso. */ }
}
/** Con un id cancella solo quella: intanto se ne può essere cominciata un'altra. */
export function cancellaBozza(id?: string) {
  if (id !== undefined && !sessionStorage.getItem(CHIAVE_BOZZA)?.includes(`"${id}"`)) return
  sessionStorage.removeItem(CHIAVE_BOZZA)
}
