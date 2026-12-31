import { QueryClient } from '@tanstack/react-query'

/** Memoria delle letture. Si svuota quando si esce o cambia persona (sessione.tsx). */
export const richieste = new QueryClient({
  defaultOptions: {
    // "always": senza rete la lettura fallisce subito e lo si può dire, invece di restare in attesa.
    // gcTime: ciò che si è letto resta finché l'app è aperta, così senza rete si apre anche la Spesa vista un'ora fa.
    queries: { networkMode: 'always', retry: 1, retryDelay: 1000, gcTime: Infinity, refetchOnReconnect: true },
  },
})

/** Cambia ciò che si vede senza toccare l'ora dell'ultima lettura: una spunta non rende di oggi i dati di ieri. */
export function correggi<T>(nome: string, come: (prima: T | undefined) => T | undefined) {
  for (const q of richieste.getQueryCache().findAll({ queryKey: [nome] })) richieste.setQueryData<T>(q.queryKey, come, { updatedAt: q.state.dataUpdatedAt })
}
