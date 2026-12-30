import type { Articolo } from '@/dominio/articolo.ts'
import { CATALOGO, type Categoria, type Posto } from '@/dominio/categorie.ts'
import { aggiungiGiorni } from '@/dominio/date.ts'

/** Giorno fisso: le prove danno sempre lo stesso risultato. */
export const OGGI = '2026-12-30'

const p = (nome: string, marca: string, categoria: Categoria, traGiorni: number, quantita = 1, posto: Posto = 'frigo'): Articolo => ({
  id: `${nome}-${traGiorni}`, codice: null, nome, marca, descrizione: '', categoria, icona: null, formato: '', quantita, posto,
  scadenza: aggiungiGiorni(OGGI, traGiorni), stimata: false, versione: 1, creato_da: null, creato_il: '2026-12-20T10:00:00Z', modificato_da: null,
})

export const PRODOTTI: readonly Articolo[] = [
  p('Mozzarella', 'Vallelata', 'mozzarella', -2), p('Petto di pollo', 'Aia', 'pollo', 0), p('Zucchine', '', 'zucchine', 1, 3), p('Spinaci', '', 'spinaci', 1),
  p('Latte intero', 'Granarolo', 'latte', 2, 2), p('Uova', '', 'uova', 3, 6), p('Ricotta', 'Santa Lucia', 'ricotta', 4), p('Yogurt greco', 'Fage', 'yogurt', 7, 2),
  p('Prosciutto cotto', 'Rovagnati', 'salumi', 9), p('Parmigiano Reggiano', '', 'formaggio', 29), p('Piselli finissimi', 'Findus', 'surgelati', 227, 1, 'freezer'),
  p('Passata di pomodoro', 'Mutti', 'passata', 429, 3, 'dispensa'), p('Riso Carnaroli', 'Scotti', 'riso', 507, 1, 'dispensa'),
]

/** Nomi al limite e un prodotto per ogni categoria. */
export const ESTREMI: readonly Articolo[] = [
  p('W'.repeat(120), 'M'.repeat(80), 'latte', -400, 99), p('<img src=x onerror=alert(1)>', '', 'altro', 0),
  p('Biscotti integrali con gocce di cioccolato fondente e nocciole del Piemonte senza zuccheri aggiunti, confezione famiglia', 'Un marchio dal nome piuttosto lungo', 'dolci', 3, 12),
  ...CATALOGO.tutte.map((v, i) => p(`Prodotto ${i + 1}`, '', v.chiave, i - 5)),
]
