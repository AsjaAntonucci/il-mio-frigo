import type { ReactNode } from 'react'

export interface Sezione {
  percorso: string
  nome: string
  /** Altri percorsi che appartengono alla sezione. */
  anche?: readonly string[]
  disegno: ReactNode
}

/** L'ordine è lo stesso su ogni dispositivo. */
export const SEZIONI: readonly Sezione[] = [
  { percorso: '/', nome: 'Frigo', anche: ['/prodotto'], disegno: <><rect x="5" y="2.5" width="14" height="19" rx="2" /><path d="M5 10h14M9 5.5v2M9 13v3.5" /></> },
  { percorso: '/ricette', nome: 'Ricette', disegno: <path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h20M8 6.5c0-1.5 1.5-1.5 1.5-3M14 6.5c0-1.5 1.5-1.5 1.5-3" /> },
  { percorso: '/aggiungi', nome: 'Aggiungi', disegno: <path d="M12 4v16M4 12h16" /> },
  { percorso: '/spesa', nome: 'Spesa', disegno: <path d="M4 8h16l-1.5 12h-13zM8.5 8a3.5 3.5 0 0 1 7 0" /> },
  { percorso: '/profilo', nome: 'Profilo', disegno: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></> },
]

const sotto = (percorso: string, base: string) => percorso === base || (base !== '/' && percorso.startsWith(`${base}/`))
export const sezioneDi = (percorso: string): Sezione | undefined =>
  SEZIONI.find((s) => [s.percorso, ...(s.anche ?? [])].some((base) => sotto(percorso, base)))
