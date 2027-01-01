import { type ReactNode, useId } from 'react'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Elenco, Voce } from '@/componenti/RigaProdotto.tsx'
import { Collegamento, Foglio } from '../accesso/ModuloAccesso.tsx'

function Parte({ titolo, children }: { titolo: string; children: ReactNode }) {
  const id = useId()
  return <section aria-labelledby={id} className="grid gap-2.5"><h2 id={id} className="text-[1.375rem]">{titolo}</h2>{children}</section>
}
const Punti = ({ children }: { children: ReactNode }) => <ul className="grid list-disc gap-1.5 pl-5">{children}</ul>

/** Ogni frase descrive ciò che l'app fa davvero. Se cambia dove vanno i dati, cambia anche qui, data compresa. */
function Testo() {
  const { VITE_TITOLARE: titolare, VITE_CONTATTO: contatto, VITE_TURNSTILE_CHIAVE: antiBot } = import.meta.env
  return (
    <div className="grid max-w-colonna gap-7">
      <p>Che cosa sa di te Il mio frigo, dove lo tiene e come cancellarlo. Testo del 1° gennaio 2027.</p>
      <Parte titolo="Che cosa si salva">
        <Punti>
          <li>Il tuo nome, l'email e la password. La password è salvata in una forma che nessuno può rileggere.</li>
          <li>Ciò che scrivi: prodotti, scadenze, lista della spesa, categorie, consumi e sprechi.</li>
          <li>Per ogni accesso: data e ora, indirizzo di rete (IP) e tipo di browser.</li>
        </Punti>
        <p>Niente pubblicità e niente statistiche su come usi l'app.</p>
      </Parte>
      <Parte titolo="A che cosa serve">
        <p>Nome, email e contenuto del frigo servono a darti il servizio che chiedi creando l'account. I dati degli accessi servono a proteggerlo.</p>
      </Parte>
      <Parte titolo="Chi li vede">
        <p>Chi è nel tuo frigo vede il tuo nome e tutto ciò che contiene, non la tua email. Chi riceve un tuo invito vede il tuo nome e quello del frigo anche prima di accettarlo. Chi gestisce l'app può aprire l'archivio per riparare un guasto.</p>
      </Parte>
      <Parte titolo="Dove stanno">
        <p>L'app usa questi servizi. Alcuni sono di aziende americane, che possono trattare dati anche fuori dall'Unione Europea. Ognuno spiega come nella sua pagina.</p>
        <Elenco>
          <Voce fuori a="https://supabase.com/privacy" titolo="Supabase" sotto="Account e contenuto del frigo, su server in Germania" />
          <Voce fuori a="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" titolo="GitHub" sotto="Il sito da cui si apre l'app: riceve il tuo indirizzo di rete" />
          <Voce fuori a="https://policies.google.com/privacy?hl=it" titolo="Google" sotto="Spedisce le email dell'account: riceve il tuo indirizzo email" />
          <Voce fuori a="https://world.openfoodfacts.org/privacy" titolo="Open Food Facts" sotto="Riceve il codice a barre che cerchi. Se il nostro server è occupato lo chiede il tuo dispositivo, e riceve anche l'indirizzo di rete" />
          {antiBot !== '' && <Voce fuori a="https://www.cloudflare.com/privacypolicy/" titolo="Cloudflare" sotto="Controlla che a entrare sia una persona: riceve indirizzo di rete e dati del browser" />}
        </Elenco>
      </Parte>
      <Parte titolo="Su questo dispositivo">
        <p>Restano il tuo accesso, una copia del frigo da guardare senza rete e il prodotto che stai scrivendo. Quando esci si cancellano. L'app non usa cookie.</p>
        <p>La fotocamera legge il codice a barre qui: le immagini non vengono salvate né spedite.</p>
      </Parte>
      <Parte titolo="Per quanto tempo">
        <p>Finché tieni l'account. Se lo elimini, spariscono subito l'account e il frigo in cui sei da solo. Un frigo condiviso resta agli altri, senza il tuo nome.</p>
        <p>Le copie di sicurezza dell'archivio si tengono al massimo 30 giorni, poi si cancellano.</p>
        <p>L'email e l'indirizzo di rete possono restare per qualche tempo nei registri tecnici di Supabase. Delle email già spedite può restare una copia nella casella da cui sono partite.</p>
      </Parte>
      <Parte titolo="I tuoi diritti">
        <p>Dal profilo puoi scaricare i tuoi dati, correggere il nome ed eliminare l'account. Per l'email, o per limitare o rifiutare un uso dei tuoi dati, scrivi al contatto qui sotto.</p>
        <p>Se pensi che i tuoi dati non siano trattati bene puoi fare reclamo.</p>
        <Elenco><Voce fuori a="https://www.garanteprivacy.it/" titolo="Garante per la protezione dei dati personali" /></Elenco>
      </Parte>
      <Parte titolo="Contatto">
        {titolare !== '' && <p>I dati li gestisce {titolare}.</p>}
        <Elenco>
          {contatto !== ''
            ? <Voce fuori a={`mailto:${contatto}`} titolo={contatto} sotto="Scrivi un'email" />
            : <Voce fuori a="https://github.com/AsjaAntonucci/il-mio-frigo/issues" titolo="Pagina del progetto su GitHub" sotto="Quello che scrivi lì è pubblico: non metterci dati personali" />}
        </Elenco>
      </Parte>
    </div>
  )
}

export function Privacy() {
  return <><Intestazione titolo="Privacy" indietro={{ a: '/profilo', testo: 'Profilo' }} /><Testo /></>
}

/** Si legge anche prima di creare l'account. */
export function PrivacyDaFuori() {
  return <Foglio titolo="Privacy"><Testo /><Collegamento a="/iscriviti">Torna a Crea account</Collegamento></Foglio>
}
