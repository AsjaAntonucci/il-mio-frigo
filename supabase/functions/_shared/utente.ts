import type { SupabaseClient } from '@supabase/supabase-js'

export interface Ambiente {
  /** Con la chiave di servizio: salta i permessi delle tabelle, quindi si usa solo dopo aver verificato chi chiama. */
  db: SupabaseClient
  /** Siti da cui si può chiamare. */
  origini: readonly string[]
}

const BYTE_MASSIMI = 4096
const TESTATE = 'authorization, apikey, content-type, x-client-info, x-region, x-supabase-api-version, traceparent, tracestate, baggage'

/** Il corpo come JSON; undefined se è troppo grande o non si legge. Si ferma appena supera il limite. */
async function leggiCorpo(richiesta: Request): Promise<unknown> {
  if (richiesta.body === null) return undefined
  const lettore = richiesta.body.getReader(), testo = new TextDecoder()
  let s = '', byte = 0
  for (;;) {
    const { done, value } = await lettore.read()
    if (done) break
    byte += value.byteLength
    if (byte > BYTE_MASSIMI) {
      await lettore.cancel()
      return undefined
    }
    s += testo.decode(value, { stream: true })
  }
  try {
    return JSON.parse(s + testo.decode())
  } catch {
    return undefined
  }
}

/**
 * Ingresso comune delle funzioni: solo dal nostro sito, solo chi ha un account, solo un certo numero di volte al minuto.
 * "lavora" riceve il corpo e chi chiama, e dà la risposta, oppure null se la richiesta non è valida.
 * Negli errori registrati non finiscono mai persone, codici o corpo delle richieste.
 */
export async function conUtente(richiesta: Request, { db, origini }: Ambiente, massimoAlMinuto: number, lavora: (corpo: unknown, chi: { id: string; gettone: string }) => Promise<object | null>): Promise<Response> {
  const origine = richiesta.headers.get('Origin')
  if (origine === null || !origini.includes(origine)) return Response.json({ errore: 'sito' }, { status: 403 })
  const headers = { 'Access-Control-Allow-Origin': origine, Vary: 'Origin', 'Cache-Control': 'no-store' }
  const rispondi = (status: number, corpo: object) => Response.json(corpo, { status, headers })

  if (richiesta.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': TESTATE, 'Access-Control-Max-Age': '86400' } })
  }
  if (richiesta.method !== 'POST') return rispondi(405, { errore: 'metodo' })

  try {
    const gettone = /^Bearer (\S+)$/.exec(richiesta.headers.get('Authorization') ?? '')?.[1]
    if (gettone === undefined) return rispondi(401, { errore: 'accesso' })
    // Lo chiede al servizio degli accessi: chi è uscito o ha eliminato l'account non passa.
    const { data, error } = await db.auth.getUser(gettone)
    if (error) {
      if (error.status !== undefined && error.status >= 400 && error.status < 500) return rispondi(401, { errore: 'accesso' })
      throw error
    }

    const conto = await db.rpc('conta_richiesta', { p_utente: data.user.id, p_massimo: massimoAlMinuto })
    if (conto.error) throw new Error(conto.error.code)
    if (conto.data !== true) return rispondi(429, { errore: 'troppe' })

    const risposta = await lavora(await leggiCorpo(richiesta), { id: data.user.id, gettone })
    return risposta ? rispondi(200, risposta) : rispondi(400, { errore: 'richiesta' })
  } catch (errore) {
    console.error('funzione non riuscita:', errore instanceof Error ? `${errore.name} ${errore.message}` : 'motivo sconosciuto')
    return rispondi(500, { errore: 'server' })
  }
}
