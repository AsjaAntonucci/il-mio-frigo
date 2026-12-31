import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import type { DataIso } from '@/dominio/date.ts'
import { inizioSprechi, type Movimento } from '@/dominio/sprechi.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { useStato } from './letture.ts'
import { useSessione } from './sessione.tsx'
import { supabase } from './supabase.ts'

const schema = z.array(z.object({ esito: z.enum(['consumato', 'buttato']), quantita: z.number(), quando: z.string(), categoria: z.string().nullable().transform((c) => c ?? 'altro') }))
/** Il server non ne dà di più alla volta. */
const PAGINA = 1000

/** I movimenti degli ultimi sei mesi del proprio frigo. */
export async function leggiSprechi(oggi: DataIso): Promise<Movimento[]> {
  const tutti: Movimento[] = []
  for (;;) {
    const { data, error, status } = await supabase.from('movimento').select('esito, quantita, quando, categoria:articolo->>categoria').gte('quando', inizioSprechi(oggi))
      .order('quando').order('id').range(tutti.length, tutti.length + PAGINA - 1).abortSignal(AbortSignal.timeout(15_000)).retry(false)
    if (error) throw erroreDati(error, status)
    const r = schema.safeParse(data)
    if (!r.success) throw new ErroreDati('server', r.error)
    tutti.push(...r.data)
    if (r.data.length < PAGINA) return tutti
  }
}

export function useSprechi(oggi: DataIso) {
  const { utente } = useSessione()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({ queryKey: ['sprechi', utente?.id, oggi], queryFn: () => leggiSprechi(oggi), enabled: utente !== null, refetchOnWindowFocus: true })
  return { righe: data, errore: useStato({ data, error, dataUpdatedAt, isFetching }).errore, riprova: () => { void refetch() } }
}
