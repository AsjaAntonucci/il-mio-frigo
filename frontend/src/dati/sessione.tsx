import type { AuthError } from '@supabase/supabase-js'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'
import { z } from 'zod'
import { cancellaCopiaLocale, CHIAVE_SESSIONE, CHIAVE_UTENTE } from './copia.ts'
import { caricaCopia } from './letture.ts'
import { richieste } from './richieste.ts'
import { supabase } from './supabase.ts'

export interface Utente { id: string; email: string; nome: string }
export type Sessione = { stato: 'attesa' | 'fuori'; utente: null } | { stato: 'dentro'; utente: Utente }

let uscitaChiesta = false
/** Chi è dentro in questa scheda. localStorage è comune a tutte: un'altra può averlo già svuotato. */
let mio: string | undefined
/** Dice alle altre schede che si è usciti apposta: Supabase lo fa solo quando la sua uscita finisce, e senza rete ci mette mezzo minuto. */
const canale = new BroadcastChannel('frigo4.uscita')
/** La mette ProviderSessione: esce senza aspettare Supabase. */
let esciSubito: () => void = () => undefined
const Contesto = createContext<Sessione | null>(null)

const leggi = (u: { id: string; email?: string | undefined; user_metadata: Record<string, unknown> }): Utente => ({ id: u.id, email: u.email ?? '', nome: typeof u.user_metadata['nome'] === 'string' ? u.user_metadata['nome'] : '' })
const uguali = (a: Sessione, b: Utente) => a.utente?.id === b.id && a.utente.email === b.email && a.utente.nome === b.nome

const schemaRicordata = z.object({ expires_at: z.number().optional(), user: z.object({ id: z.string(), email: z.string().optional(), user_metadata: z.record(z.string(), z.unknown()) }) })
/** Chi è dentro secondo la memoria di Supabase: si sa subito, senza rete e con l'accesso scaduto. Se il server non è d'accordo lo dice dopo. */
function ricordata(): Utente | null {
  try { return leggi(schemaRicordata.parse(JSON.parse(localStorage.getItem(CHIAVE_SESSIONE) ?? 'null')).user) } catch { return null }
}

/** Chi entra non trova niente di chi c'era prima. All'apertura va fatto prima di leggere: dopo butterebbe via le letture già partite. */
function ricorda(id: string) {
  // Chi è entrato da un'altra scheda lì ha già scritto il suo nome, ma nella memoria di questa c'è ancora chi c'era prima.
  const altro = mio !== undefined && mio !== id
  mio = id
  if (!altro && localStorage.getItem(CHIAVE_UTENTE) === id) return
  dimentica(id)
  localStorage.setItem(CHIAVE_UTENTE, id)
}

export function ProviderSessione({ children }: { children: ReactNode }) {
  const [sessione, imposta] = useState<Sessione>(() => {
    const utente = ricordata()
    if (!utente) return { stato: 'attesa', utente }
    ricorda(utente.id)
    caricaCopia(utente.id)
    return { stato: 'dentro', utente }
  })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (!s) {
        // Accesso scaduto e niente rete per rinnovarlo: non è uscito nessuno, si guarda la copia.
        if (evento === 'INITIAL_SESSION' && ricordata()) return
        // Uscita non chiesta qui (accesso scaduto, o chiuso da un altro dispositivo): la scheda a metà aspetta chi la stava scrivendo.
        if (evento === 'SIGNED_OUT') dimentica(uscitaChiesta ? undefined : mio)
        uscitaChiesta = false
        imposta({ stato: 'fuori', utente: null })
        return
      }
      const utente = leggi(s.user)
      ricorda(utente.id)
      imposta((prima) => (uguali(prima, utente) ? prima : { stato: 'dentro', utente }))
    })
    esciSubito = () => {
      uscitaChiesta = false
      localStorage.removeItem(CHIAVE_SESSIONE)
      dimentica()
      imposta({ stato: 'fuori', utente: null })
    }
    const sente = (e: MessageEvent) => {
      if (e.data !== mio) return
      dimentica()
      imposta({ stato: 'fuori', utente: null })
    }
    canale.addEventListener('message', sente)
    return () => { data.subscription.unsubscribe(); canale.removeEventListener('message', sente) }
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
  const chi = mio
  // Senza rete il server non si può avvisare, e con l'accesso scaduto Supabase ci proverebbe per mezzo minuto: chiuderebbe poi l'accesso di chi entra intanto.
  if (dove === 'ovunque' || navigator.onLine) {
    uscitaChiesta = true
    const uscita = supabase.auth.signOut({ scope: dove === 'qui' ? 'local' : 'global' }).then(({ error }) => { if (error) uscitaChiesta = false; return error })
    const errore = await (dove === 'ovunque' ? uscita : Promise.race([uscita, new Promise<null>((fine) => { setTimeout(() => { fine(null) }, 1_500) })]))
    if (dove === 'ovunque' && errore) return errore
  }
  if (dove === 'qui' && localStorage.getItem(CHIAVE_SESSIONE) !== null) esciSubito()
  canale.postMessage(chi)
  return null
}
