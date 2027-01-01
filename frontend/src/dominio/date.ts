/** Giorno come 'AAAA-MM-GG'. I conti si fanno in UTC: il cambio dell'ora non sposta mai un giorno. */
export type DataIso = string
export type StatoScadenza = 'scaduto' | 'presto' | 'bene'

/** Fino a quanti giorni da oggi un prodotto "scade presto". */
export const GIORNI_PRESTO = 3
const GIORNO = 86_400_000
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'] as const

const due = (n: number) => String(n).padStart(2, '0')
const inMs = (d: DataIso) => Date.parse(`${d}T00:00:00Z`)
const daMs = (ms: number): DataIso => new Date(ms).toISOString().slice(0, 10)

export function dataValida(testo: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(testo)) return false
  const ms = inMs(testo)
  return !Number.isNaN(ms) && daMs(ms) === testo
}

/** Il giorno di chi guarda lo schermo, non quello di Greenwich. */
export function oggi(adesso: Date = new Date()): DataIso {
  return `${String(adesso.getFullYear()).padStart(4, '0')}-${due(adesso.getMonth() + 1)}-${due(adesso.getDate())}`
}

export const aggiungiGiorni = (d: DataIso, n: number): DataIso => daMs(inMs(d) + n * GIORNO)
export const giorniTra = (da: DataIso, a: DataIso): number => Math.round((inMs(a) - inMs(da)) / GIORNO)

const MESI_INTERI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'] as const

/** "2028-03" → "Marzo" */
export function nomeMese(mese: string): string {
  const nome = MESI_INTERI[Number(mese.slice(5, 7)) - 1] ?? ''
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

/** "3 marzo 2028" */
export function dataEstesa(d: DataIso): string {
  const g = new Date(inMs(d))
  return `${g.getUTCDate()} ${MESI_INTERI[g.getUTCMonth()] ?? ''} ${g.getUTCFullYear()}`
}

const ORA = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })
/** Quando è successo, per chi guarda "adesso": "alle 18:20", "ieri alle 18:20", "il 28 dicembre alle 18:20". */
export function momento(ms: number, adesso: DataIso): string {
  const quando = new Date(ms), giorno = oggi(quando), ora = `alle ${ORA.format(quando)}`, passati = giorniTra(giorno, adesso)
  if (passati === 0) return ora
  if (passati === 1) return `ieri ${ora}`
  const data = giorno.slice(0, 4) === adesso.slice(0, 4) ? dataEstesa(giorno).slice(0, -5) : dataEstesa(giorno)
  return `${/^(8|11) /.test(data) ? "l'" : 'il '}${data} ${ora}`
}

export function dataBreve(d: DataIso): string {
  const g = new Date(inMs(d))
  return `${g.getUTCDate()} ${MESI[g.getUTCMonth()] ?? ''} ${g.getUTCFullYear()}`
}

export function etichettaScadenza(scadenza: DataIso, oggi: DataIso): string {
  const n = giorniTra(oggi, scadenza)
  if (n < 0) return `Scaduto da ${-n} ${n === -1 ? 'giorno' : 'giorni'}`
  if (n === 0) return 'Oggi'
  if (n === 1) return 'Domani'
  return n <= 14 ? `Tra ${n} giorni` : dataBreve(scadenza)
}

/** Sul ripiano: il giorno per l'anno che viene, mese e anno per le date lontane. Quella intera è nel dettaglio. */
export function etichettaBreve(scadenza: DataIso, oggi: DataIso): string {
  const n = giorniTra(oggi, scadenza)
  if (n <= 14) return etichettaScadenza(scadenza, oggi)
  const [giorno = '', mese = '', anno = ''] = dataBreve(scadenza).split(' ')
  return n < 300 ? `${giorno} ${mese}` : `${mese} ${anno}`
}

export function statoScadenza(scadenza: DataIso, oggi: DataIso): StatoScadenza {
  const n = giorniTra(oggi, scadenza)
  return n < 0 ? 'scaduto' : n <= GIORNI_PRESTO ? 'presto' : 'bene'
}

const { compare } = new Intl.Collator('it')
/** L'ordine dei ripiani. */
export const perScadenza = (a: { nome: string; scadenza: DataIso }, b: { nome: string; scadenza: DataIso }): number =>
  a.scadenza < b.scadenza ? -1 : a.scadenza > b.scadenza ? 1 : compare(a.nome, b.nome)
