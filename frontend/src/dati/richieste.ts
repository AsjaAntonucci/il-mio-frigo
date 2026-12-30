import { QueryClient } from '@tanstack/react-query'

/** Memoria delle letture. Si svuota quando si esce o cambia persona (sessione.tsx). */
export const richieste = new QueryClient({
  defaultOptions: {
    // "always": senza rete la lettura fallisce subito e lo si può dire, invece di restare in attesa.
    queries: { networkMode: 'always', retry: 1, retryDelay: 1000 },
  },
})
