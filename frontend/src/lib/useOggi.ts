import { useSyncExternalStore } from 'react'
import { type DataIso, oggi } from '@/dominio/date.ts'

function ascolta(cambiato: () => void) {
  const timer = setInterval(cambiato, 30_000)
  document.addEventListener('visibilitychange', cambiato)
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', cambiato) }
}
/** Il giorno di oggi. Passata la mezzanotte la schermata si aggiorna da sola. */
export const useOggi = (): DataIso => useSyncExternalStore(ascolta, () => oggi())
