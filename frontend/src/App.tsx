import { QueryClientProvider } from '@tanstack/react-query'
import { Fragment } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { Guscio } from './componenti/Guscio.tsx'
import { ProviderMessaggio } from './componenti/Messaggio.tsx'
import { ProviderCategorie } from './dati/categorie.tsx'
import { richieste } from './dati/richieste.ts'
import { PreparaSpesa } from './dati/spesa.ts'
import { dopoAccesso } from './dati/invito.ts'
import { ProviderSessione, useSessione } from './dati/sessione.tsx'
import { Accedi } from './schermate/accesso/Accedi.tsx'
import { Conferma } from './schermate/accesso/Conferma.tsx'
import { Importa, PrimaCopia } from './schermate/accesso/Importa.tsx'
import { Invito } from './schermate/accesso/Invito.tsx'
import { Iscriviti } from './schermate/accesso/Iscriviti.tsx'
import { NuovaPassword } from './schermate/accesso/NuovaPassword.tsx'
import { Foglio } from './schermate/accesso/ModuloAccesso.tsx'
import { Porta, PortaCheSiMuove } from './schermate/accesso/Porta.tsx'
import { Recupera } from './schermate/accesso/Recupera.tsx'
import { Aggiungi } from './schermate/aggiungi/Aggiungi.tsx'
import { Dettaglio } from './schermate/frigo/Dettaglio.tsx'
import { Elenco } from './schermate/frigo/Elenco.tsx'
import { Categorie } from './schermate/profilo/Categorie.tsx'
import { Elimina } from './schermate/profilo/Elimina.tsx'
import { Licenze } from './schermate/profilo/Licenze.tsx'
import { Password } from './schermate/profilo/Password.tsx'
import { Privacy, PrivacyDaFuori } from './schermate/profilo/Privacy.tsx'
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
            <Route path="/invito/:codice" element={<Invito />} />
            <Route path="/importa" element={<Importa />} />
            <Route path="/privacy" element={<PrivacyDaFuori />} />
          </Route>
          <Route element={<SoloDentro />}>
            <Route path="/" element={<PrimaCopia><Elenco /></PrimaCopia>}><Route path="prodotto/:id/:azione?" element={<Dettaglio />} /></Route>
            <Route path="/aggiungi/:passo?/:codice?" element={<Aggiungi />} />
            <Route path="/profilo/categorie" element={<Categorie />} />
            <Route path="/profilo/licenze" element={<Licenze />} />
            <Route path="/profilo/privacy" element={<Privacy />} />
            <Route path="/profilo/password" element={<Password />} />
            <Route path="/profilo/elimina" element={<Elimina />} />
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
  const { stato, utente } = useSessione()
  const { pathname, search } = useLocation()
  // Da Profilo si esce apposta: chi accede dopo, magari un'altra persona, comincia dal frigo.
  if (stato === 'fuori') return <Navigate to="/accedi" replace state={pathname.startsWith('/profilo') ? null : { da: pathname + search }} />
  if (!utente) return <Porta>{ATTESA}</Porta>
  // La chiave chiude tutto se da un'altra scheda entra un'altra persona: una domanda o una bozza della prima non devono agire per lei.
  return <Guscio><PreparaSpesa /><Fragment key={utente.id}><Outlet /></Fragment></Guscio>
}

/**
 * Dopo l'accesso si torna alla pagina che si voleva aprire, o all'invito aperto prima di entrare.
 * La chiave fa ricominciare la schermata: "Torna ad Accedi" funziona anche se si è già lì, con il messaggio sulla posta.
 */
function SoloFuori() {
  const { stato } = useSessione()
  const { key, state } = useLocation() as { key: string; state: { da?: unknown } | null }
  if (stato === 'attesa') return ATTESA
  return stato === 'dentro' ? <Navigate to={dopoAccesso(state?.da)} replace /> : <Fragment key={key}><Outlet /></Fragment>
}
