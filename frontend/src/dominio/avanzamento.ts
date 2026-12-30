import type { Passo, Ricerca } from '@/dati/cerca.ts'

export interface VocePasso { testo: string; stato: 'attesa' | 'ora' | 'fatto' | 'fermo'; nota?: string }

const DATABASE = 'Cerco nel database', ARCHIVIO = 'Cerco in Open Food Facts', CAMPI = 'Compilo i campi'
const NIENTE = 'Nessun risultato', NON_ANCORA = "Non c'è ancora"

/** I passi veri della ricerca, come stanno in questo momento. "passo" è l'ultimo cominciato. */
export function vociRicerca(codice: string, passo: Passo | null, esito: Ricerca | null): VocePasso[] {
  const letto: VocePasso = { testo: 'Leggo il codice', stato: 'fatto', nota: codice }
  if (passo === null) return [letto]
  const nelCatalogo = passo === 'catalogo', testo = nelCatalogo ? DATABASE : ARCHIVIO
  const prima: VocePasso[] = nelCatalogo ? [letto] : [letto, { testo: DATABASE, stato: 'fatto', nota: NON_ANCORA }]
  const campi: VocePasso = { testo: CAMPI, stato: esito ? 'fatto' : 'attesa' }
  switch (esito?.esito) {
    case undefined: return [...prima, { testo, stato: 'ora' }, ...(nelCatalogo ? [{ testo: ARCHIVIO, stato: 'attesa' } as const] : []), campi]
    case 'trovato': {
      const { marca, formato, categoria } = esito.prodotto
      return [...prima, { testo, stato: 'fatto', nota: marca && formato && categoria !== 'altro' ? 'Trovato' : 'Trovato, ma mancano dei dati' }, campi]
    }
    case 'sconosciuto': return [...prima, { testo, stato: 'fatto', nota: NIENTE }]
    case 'non_raggiungibile': return [...prima, { testo, stato: 'fermo', nota: nelCatalogo ? 'Internet non risponde' : 'Non risponde' }]
  }
}
