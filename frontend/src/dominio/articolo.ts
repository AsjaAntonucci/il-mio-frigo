import { z } from 'zod'
import { type Categoria, formaValida, POSTI } from './categorie.ts'
import { normalizzaCodice } from './codice.ts'
import { dataValida } from './date.ts'
import { LIMITI } from './limiti.ts'
import { rigaDiTesto } from './testo.ts'

export { LIMITI }

// Solo la forma: la categoria messa da un'app più nuova non si deve perdere modificando il prodotto.
const categoria = z.string().refine((c: Categoria) => formaValida(c), 'Scegli una categoria')

export const schemaArticolo = z.object({
  codice: z
    .string()
    .refine((c) => normalizzaCodice(c) === c, 'Il codice a barre non è valido')
    .nullable(),
  nome: rigaDiTesto('Nome', LIMITI.nome).refine((s) => s !== '', 'Scrivi il nome del prodotto'),
  marca: rigaDiTesto('Marca', LIMITI.marca),
  descrizione: rigaDiTesto('Descrizione', LIMITI.descrizione),
  categoria,
  icona: categoria.nullable(),
  formato: rigaDiTesto('Formato', LIMITI.formato),
  quantita: z
    .number('Scrivi la quantità')
    .refine((n) => Number.isInteger(n) && n >= 1 && n <= LIMITI.quantita, `La quantità va da 1 a ${LIMITI.quantita}`),
  posto: z.enum(POSTI, 'Scegli dove metterlo'),
  scadenza: z
    .string()
    .refine((d) => dataValida(d) && d >= '2000-01-01' && d <= '2100-12-31', 'Scegli una data di scadenza valida'),
  stimata: z.boolean(),
})

export type DatiArticolo = z.output<typeof schemaArticolo>

export interface Articolo extends DatiArticolo {
  id: string
  versione: number
  creato_da: string | null
  creato_il: string
  modificato_da: string | null
}
