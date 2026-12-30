/** Gli stessi limiti sono ripetuti nel database (supabase/migrations): qui servono per avvisare prima. */
export const LIMITI = { nome: 120, marca: 80, descrizione: 160, formato: 40, quantita: 99 } as const
