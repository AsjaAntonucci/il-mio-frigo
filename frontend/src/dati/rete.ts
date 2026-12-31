import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ErroreDati } from './errori.ts'
import { richieste } from './richieste.ts'

// Da sola la libreria crede di essere in rete finché non cambia qualcosa: aprendo l'app senza, il ritorno non lo noterebbe.
onlineManager.setOnline(navigator.onLine)
/** A volte il browser dice "senza rete" e si sbaglia. Se una lettura riesce la rete c'è: altrimenti non si potrebbe più modificare niente. */
richieste.getQueryCache().subscribe((e) => {
  if (e.type !== 'updated') return
  if (e.action.type === 'success' && !e.action.manual) onlineManager.setOnline(true)
  else if (!navigator.onLine && e.action.type === 'error' && e.action.error instanceof ErroreDati && e.action.error.tipo === 'rete') onlineManager.setOnline(false)
})
/** Tornata la rete si rilegge tutto: l'errore di prima non vale più, e finché la risposta non arriva non se ne dice un altro. */
onlineManager.subscribe((si) => {
  if (si) for (const q of richieste.getQueryCache().getAll()) if (q.state.data !== undefined && q.state.error) q.setState({ error: null, status: 'success' })
})

/** Vero se il dispositivo non ha rete. Con una rete che c'è ma non risponde resta falso: lì è l'errore a dirlo. */
export const useSenzaRete = (): boolean => useSyncExternalStore((f) => onlineManager.subscribe(f), () => !onlineManager.isOnline())
