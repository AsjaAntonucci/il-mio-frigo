import type { AuthError, User } from '@supabase/supabase-js'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'
import { cancellaCopiaLocale, CHIAVE_SESSIONE } from './copia.ts'
import { richieste } from './richieste.ts'
import { supabase } from './supabase.ts'

export interface Utente { id: string; email: string; nome: string }
export type Sessione = { stato: 'attesa' | 'fuori'; utente: null } | { stato: 'dentro'; utente: Utente }

/** Di chi sono i dati copiati su questo dispositivo. */
const CHIAVE_UTENTE = 'frigo4.utente'
let uscitaChiesta = false
const Contesto = createContext<Sessione | null>(null)

const leggi = (u: User): Utente => ({ id: u.id, email: u.email ?? '', nome: typeof u.user_metadata['nome'] === 'string' ? u.user_metadata['nome'] : '' })
const uguali = (a: Sessione, b: Utente) => a.utente?.id === b.id && a.utente.email === b.email && a.utente.nome === b.nome

/** Prima ancora di leggere la sessione: su questo dispositivo ce n'è una? */
export const eraDentro = (): boolean => localStorage.getItem(CHIAVE_SESSIONE) !== null

export function ProviderSessione({ children }: { children: ReactNode }) {
  const [sessione, imposta] = useState<Sessione>({ stato: 'attesa', utente: null })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (!s) {
        // Uscita non chiesta qui (accesso scaduto, o chiuso da un altro dispositivo): la scheda a metà aspetta chi la stava scrivendo.
        if (evento === 'SIGNED_OUT') dimentica(uscitaChiesta ? undefined : localStorage.getItem(CHIAVE_UTENTE) ?? undefined)
        uscitaChiesta = false
        imposta({ stato: 'fuori', utente: null })
        return
      }
      const utente = leggi(s.user)
      if (localStorage.getItem(CHIAVE_UTENTE) !== utente.id) {
        dimentica(utente.id)
        localStorage.setItem(CHIAVE_UTENTE, utente.id)
      }
      imposta((prima) => (uguali(prima, utente) ? prima : { stato: 'dentro', utente }))
    })
    return () => { data.subscription.unsubscribe() }
  }, [])

  // Se da un altro dispositivo si è scelto "Esci da tutti", qui lo si scopre all'apertura o al ritorno sull'app.
  const id = sessione.utente?.id
  useEffect(() => {
    if (id === undefined) return
    const controlla = () => { if (document.visibilityState === 'visible') void ancoraValida() }
    controlla()
    document.addEventListener('visibilitychange', controlla)
    return () => { document.removeEventListener('visibilitychange', controlla) }
  }, [id])

  return <Contesto value={sessione}>{children}</Contesto>
}

function dimentica(salvo?: string) {
  cancellaCopiaLocale(salvo)
  richieste.clear()
}

/** Una sessione chiusa dal server la cancella già la libreria; un account eliminato no. */
async function ancoraValida() {
  const { error } = await supabase.auth.getUser()
  if (error?.code === 'user_not_found') await supabase.auth.signOut({ scope: 'local' })
}

export function useSessione(): Sessione {
  const s = use(Contesto)
  if (!s) throw new Error('useSessione va usata dentro <ProviderSessione>')
  return s
}

/** Da questo dispositivo si esce sempre, anche senza rete. Dagli altri serve la rete: se manca, torna l'errore. */
export async function esci(dove: 'qui' | 'ovunque'): Promise<AuthError | null> {
  uscitaChiesta = true
  const { error } = await supabase.auth.signOut({ scope: dove === 'qui' ? 'local' : 'global' })
  if (error) uscitaChiesta = false
  return dove === 'qui' ? null : error
}
