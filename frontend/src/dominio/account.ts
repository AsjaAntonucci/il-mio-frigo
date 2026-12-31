import { z } from 'zod'
import { rigaDiTesto } from './testo.ts'

/** Dentro l'app non si può chiedere il recupero: si dice dove si fa. */
export const PASSWORD_ERRATA = 'Password non corretta. Se non la ricordi, esci dall\'account e in Accedi tocca "Password dimenticata".'
export const PASSWORD_MINIMA = 10
/** Oltre i 72 byte il server taglierebbe la password. */
const PASSWORD_MASSIMA = 72

const email = z.string().trim().pipe(z.email("Scrivi un'email valida, per esempio nome@esempio.it"))
const nuovaPassword = z
  .string()
  .min(PASSWORD_MINIMA, `Usa almeno ${PASSWORD_MINIMA} caratteri`)
  .refine((p) => new TextEncoder().encode(p).length <= PASSWORD_MASSIMA, `Password troppo lunga: al massimo ${PASSWORD_MASSIMA} caratteri`)

/** Il nome di una persona o di un frigo. */
export const schemaNome = rigaDiTesto('Nome', 40).refine((n) => n !== '', 'Scrivi un nome')
export const schemaCambio = z.object({ attuale: z.string().min(1, 'Scrivi la password attuale'), password: nuovaPassword })

export const schemaAccesso = z.object({ email, password: z.string().min(1, 'Scrivi la password') })
export const schemaIscrizione = z.object({ nome: rigaDiTesto('Nome', 40).refine((n) => n !== '', 'Scrivi il tuo nome'), email, password: nuovaPassword })
export const schemaRecupero = z.object({ email })
export const schemaNuovaPassword = z.object({ password: nuovaPassword })
