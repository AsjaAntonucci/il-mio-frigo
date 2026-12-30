/** Codice a barre controllato (EAN-8, EAN-13, UPC-A), oppure null. L'UPC-A diventa di 13 cifre, come negli archivi. */
export function normalizzaCodice(testo: string): string | null {
  const c = testo.replace(/[\s-]/g, '')
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(c)) return null
  let somma = 0
  for (let i = c.length - 2, peso = 3; i >= 0; i--, peso = 4 - peso) somma += Number(c[i]) * peso
  if ((10 - (somma % 10)) % 10 !== Number(c.at(-1))) return null
  return c.length === 12 ? `0${c}` : c
}

/** Etichette stampate dalla bilancia del negozio: il codice cambia ogni volta, cercarlo o impararlo non serve. */
export const codiceDelNegozio = (codice: string): boolean => codice.length === 13 && codice.startsWith('2')

/** Contro le letture sbagliate: risponde solo quando lo stesso codice arriva due volte di fila. */
export function doppiaLettura(): (codice: string) => string | null {
  let ultimo: string | null = null
  return (codice) => {
    const uguale = codice === ultimo
    ultimo = codice
    return uguale ? codice : null
  }
}

/** Per quanto un prodotto deve sparire dalla fotocamera prima che lo si possa rileggere. */
const TOLTO_DOPO = 1500

/**
 * Le letture della fotocamera, una dopo l'altra (null: in quel fotogramma niente). Risponde con il codice da aprire.
 * Quello appena gestito, che di solito è ancora lì davanti, non torna finché non lo si toglie; un altro passa subito.
 */
export function filtroLetture(): { letto: (codice: string | null, adesso: number) => string | null; gestito: (codice: string) => void } {
  let doppia = doppiaLettura(), fatto: string | null = null, sparitoDa: number | null = null
  return {
    letto(codice, adesso) {
      if (codice !== null && codice === fatto) { sparitoDa = null; return null }
      if (fatto !== null) {
        sparitoDa ??= adesso
        if (adesso - sparitoDa >= TOLTO_DOPO) fatto = null
      }
      return codice === null ? null : doppia(codice)
    },
    gestito(codice) { fatto = codice; sparitoDa = null; doppia = doppiaLettura() },
  }
}
