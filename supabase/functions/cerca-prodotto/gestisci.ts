/* Ricerca per codice a barre: prima il catalogo comune, poi Open Food Facts. Senza Deno, così si prova anche da Node. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { chiediArchivio } from '../../../frontend/src/dati/archivio.ts'
import { codiceDelNegozio, normalizzaCodice } from '../../../frontend/src/dominio/codice.ts'
import { type Ambiente, conUtente } from '../_shared/utente.ts'

/** Una scansione ne può usare due: prima solo il catalogo, poi anche l'archivio. */
const RICHIESTE_AL_MINUTO = 60
const GIORNI = { trovato: 180, sconosciuto: 14 }
/** Meno degli 8 secondi che aspetta l'app, così resta il tempo per rispondere. */
const ATTESA = 6000
const COLONNE = 'trovato, nome, marca, categoria, formato, posto, fonte, controllato_il'

interface Riga { trovato: boolean; nome: string; marca: string; categoria: string | null; formato: string; posto: string | null; fonte: string; controllato_il: string }

async function cerca(db: SupabaseClient, codice: string, attesa: number, soloCatalogo: boolean): Promise<object> {
  const lettura = await db.from('catalogo').select(COLONNE).eq('codice', codice).maybeSingle<Riga>()
  if (lettura.error) console.error('catalogo non letto:', lettura.error.code)
  const riga = lettura.data
  const ricordato = riga?.trovato
    ? { esito: 'trovato', prodotto: { nome: riga.nome, marca: riga.marca, categoria: riga.categoria, formato: riga.formato, posto: riga.posto, fonte: riga.fonte } }
    : { esito: 'sconosciuto' }
  if (riga) {
    const giorni = (Date.now() - Date.parse(riga.controllato_il)) / 86_400_000
    if (giorni < (riga.trovato ? GIORNI.trovato : GIORNI.sconosciuto)) return ricordato
  }

  if (soloCatalogo) return { esito: 'da_cercare' }

  const r = await chiediArchivio(codice, { segnale: AbortSignal.timeout(attesa), testate: { 'User-Agent': 'IlMioFrigo/4.0' } })
  // Un guasto non si salva mai. Se il prodotto era noto, il dato vecchio vale più di niente.
  if (r.esito === 'occupato' || r.esito === 'non_raggiungibile') return riga?.trovato ? ricordato : r

  const vuoto = { nome: '', marca: '', categoria: null, formato: '', posto: null, fonte: '' }
  const nuova = r.esito === 'trovato' ? { ...r.prodotto, fonte: 'openfoodfacts' } : vuoto
  const { error } = await db.from('catalogo').upsert({ codice, trovato: r.esito === 'trovato', ...nuova, controllato_il: new Date().toISOString() })
  if (error) console.error('catalogo non aggiornato:', error.code)
  return r.esito === 'trovato' ? { esito: 'trovato', prodotto: nuova } : r
}

export const gestisci = (richiesta: Request, ambiente: Ambiente & { attesa?: number }): Promise<Response> =>
  conUtente(richiesta, ambiente, RICHIESTE_AL_MINUTO, async (corpo) => {
    const scritto = typeof corpo === 'object' && corpo !== null && 'codice' in corpo ? corpo.codice : null
    const solo = typeof corpo === 'object' && corpo !== null && 'solo' in corpo && corpo.solo === 'catalogo'
    const codice = typeof scritto === 'string' && scritto.length <= 20 ? normalizzaCodice(scritto) : null
    if (codice === null) return null
    return codiceDelNegozio(codice) ? { esito: 'sconosciuto' } : cerca(ambiente.db, codice, ambiente.attesa ?? ATTESA, solo)
  })
