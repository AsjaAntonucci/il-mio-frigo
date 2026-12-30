import { QueryClientProvider } from '@tanstack/react-query'
import { Fragment } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { Guscio } from './componenti/Guscio.tsx'
import { Intestazione } from './componenti/Intestazione.tsx'
import { ProviderMessaggio } from './componenti/Messaggio.tsx'
import { Stato } from './componenti/Stato.tsx'
import { ProviderCategorie } from './dati/categorie.tsx'
import { richieste } from './dati/richieste.ts'
import { eraDentro, ProviderSessione, useSessione } from './dati/sessione.tsx'
import { Accedi } from './schermate/accesso/Accedi.tsx'
import { Conferma } from './schermate/accesso/Conferma.tsx'
import { Iscriviti } from './schermate/accesso/Iscriviti.tsx'
import { NuovaPassword } from './schermate/accesso/NuovaPassword.tsx'
import { Foglio } from './schermate/accesso/ModuloAccesso.tsx'
import { Porta, PortaCheSiMuove } from './schermate/accesso/Porta.tsx'
import { Recupera } from './schermate/accesso/Recupera.tsx'
import { Aggiungi } from './schermate/aggiungi/Aggiungi.tsx'
import { Dettaglio } from './schermate/frigo/Dettaglio.tsx'
import { Elenco } from './schermate/frigo/Elenco.tsx'
import { Categorie } from './schermate/profilo/Categorie.tsx'
import { Licenze } from './schermate/profilo/Licenze.tsx'
import { Profilo } from './schermate/profilo/Profilo.tsx'
import { Ricetta } from './schermate/ricette/Ricetta.tsx'
import { Ricette } from './schermate/ricette/Ricette.tsx'
import { Spesa } from './schermate/spesa/Spesa.tsx'

/** Indirizzi con #: GitHub Pages serve un solo file. */
export function App() {
  return (
    <QueryClientProvider client={richieste}><ProviderSessione><ProviderCategorie><ProviderMessaggio>
      {/* Senza rinvii: un filtro toccato si vede scelto subito, anche su un telefono lento. */}
      <HashRouter useTransitions={false}>
        <Routes>
          <Route element={<Porta><Outlet /></Porta>}>
            <Route element={<SoloFuori />}>
              <Route path="/accedi" element={<Accedi />} />
              <Route path="/iscriviti" element={<Iscriviti />} />
              <Route path="/recupera" element={<Recupera />} />
            </Route>
            {/* Dalle email: valgono anche se su questo dispositivo c'è già qualcuno. */}
            <Route path="/conferma" element={<Conferma />} />
            <Route path="/nuova-password" element={<NuovaPassword />} />
          </Route>
          <Route element={<SoloDentro />}>
            <Route path="/" element={<Elenco />}><Route path="prodotto/:id/:azione?" element={<Dettaglio />} /></Route>
            <Route path="/aggiungi/:passo?/:codice?" element={<Aggiungi />} />
            <Route path="/profilo/categorie" element={<Categorie />} />
            <Route path="/profilo/licenze" element={<Licenze />} />
            <Route path="/ricette" element={<Ricette />} />
            <Route path="/ricette/:id" element={<Ricetta />} />
            <Route path="/spesa" element={<Spesa />} />
            <Route path="/profilo" element={<Profilo />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <PortaCheSiMuove />
      </HashRouter>
    </ProviderMessaggio></ProviderCategorie></ProviderSessione></QueryClientProvider>
  )
}

const ATTESA = <Foglio titolo="Un momento"><p role="status">Apro il frigo.</p></Foglio>

function SoloDentro() {
  const { stato } = useSessione()
  const { pathname, search } = useLocation()
  // Da Profilo si esce apposta: chi accede dopo, magari un'altra persona, comincia dal frigo.
  if (stato === 'fuori') return <Navigate to="/accedi" replace state={pathname === '/profilo' ? null : { da: pathname + search }} />
  // Chi era già dentro non vede la porta nemmeno per un attimo.
  if (stato === 'attesa' && !eraDentro()) return <Porta>{ATTESA}</Porta>
  return <Guscio>{stato === 'attesa' ? <><Intestazione titolo="Frigo" /><Stato tipo="caricamento" titolo="Apro il frigo" testo="Un momento." /></> : <Outlet />}</Guscio>
}

/**
 * Dopo l'accesso si torna alla pagina che si voleva aprire.
 * La chiave fa ricominciare la schermata: "Torna ad Accedi" funziona anche se si è già lì, con il messaggio sulla posta.
 */
function SoloFuori() {
  const { stato } = useSessione()
  const { key, state } = useLocation() as { key: string; state: { da?: unknown } | null }
  if (stato === 'attesa') return ATTESA
  return stato === 'dentro' ? <Navigate to={typeof state?.da === 'string' ? state.da : '/'} replace /> : <Fragment key={key}><Outlet /></Fragment>
}
