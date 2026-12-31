import { z } from 'zod'
import { oggi } from '@/dominio/date.ts'
import { CHIAVE_31, type Dati31, leggi31 } from '@/dominio/importa31.ts'
import { CHIAVE_CHIESTO_31 } from './copia.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { richieste } from './richieste.ts'
import { supabase } from './supabase.ts'

/** Ciò che la 3.1 ha lasciato su questo dispositivo, o null. Si legge soltanto: la 3.1 continua a usarlo. */
export function dati31(): Dati31 | null {
  try { return leggi31(localStorage.getItem(CHIAVE_31), oggi()) } catch { return null }
}

/** La domanda si fa una volta per dispositivo; da Profilo la copia si può fare sempre. */
export const chiesto31 = () => localStorage.getItem(CHIAVE_CHIESTO_31) !== null
export function segnaChiesto31() {
  try { localStorage.setItem(CHIAVE_CHIESTO_31, '1') } catch { /* Memoria piena: si richiederà. */ }
}

const schema = z.object({ prodotti: z.number(), spesa: z.number(), movimenti: z.number() })
export type Copiati = z.output<typeof schema>

/** Tutto o niente. Si può ripetere: il server salta ciò che ha già copiato in questo frigo, e dice quanti ne ha aggiunti. */
export async function copia31({ articoli, spesa, movimenti }: Dati31): Promise<Copiati> {
  const risposta = await supabase.rpc('copia_31', { p_articoli: articoli, p_spesa: spesa, p_movimenti: movimenti }).abortSignal(AbortSignal.timeout(30_000))
  const { error } = risposta
  if (error) throw error.code === 'PT409' && error.message === 'frigo_pieno' ? new ErroreDati('insieme', error) : erroreDati(error, risposta.status)
  const r = schema.safeParse(risposta.data)
  if (!r.success) throw new ErroreDati('server', r.error)
  for (const chiave of ['articoli', 'spesa', 'sprechi']) void richieste.invalidateQueries({ queryKey: [chiave] })
  return r.data
}
