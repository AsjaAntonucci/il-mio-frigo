import { useSyncExternalStore } from 'react'
import type { Categoria } from '@/dominio/categorie.ts'

type Disegna = (c: Categoria) => string
let disegna: Disegna | null = null
let inCorso: Promise<void> | null = null
const ascoltano = new Set<() => void>()

const riprova = () => {
  if (document.visibilityState === 'hidden') return
  document.removeEventListener('visibilitychange', riprova)
  window.removeEventListener('online', riprova)
  void caricaDisegni()
}

/** I disegni stanno in un file a parte: la prima schermata non li aspetta. Se non arrivano si riprova al ritorno sull'app. */
export function caricaDisegni(): Promise<void> {
  inCorso ??= import('./componi.ts').then(
    (m) => { disegna = m.disegnoDi; for (const avvisa of ascoltano) avvisa() },
    () => {
      inCorso = null
      document.addEventListener('visibilitychange', riprova)
      window.addEventListener('online', riprova)
    },
  )
  return inCorso
}

const ascolta = (avvisa: () => void) => { ascoltano.add(avvisa); return () => { ascoltano.delete(avvisa) } }
/** Null finché i disegni non sono arrivati. */
export const useDisegni = (): Disegna | null => useSyncExternalStore(ascolta, () => disegna)
