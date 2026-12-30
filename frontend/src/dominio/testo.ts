import { z } from 'zod'

/** PostgreSQL conta i caratteri, JavaScript le unità UTF-16: una emoji ne vale due. */
const caratteri = (s: string) => Array.from(s).length

/** Una riga di testo: a capo e caratteri invisibili diventano spazi. */
export const rigaDiTesto = (campo: string, massimo: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\p{Cc}\s]+/gu, ' ').trim())
    .refine((s) => caratteri(s) <= massimo, `${campo}: al massimo ${massimo} caratteri`)
