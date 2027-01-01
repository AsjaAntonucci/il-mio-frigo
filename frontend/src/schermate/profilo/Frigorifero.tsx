import { type ReactNode, useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Finestra, useFinestra } from '@/componenti/Finestra.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Comando, Elenco, RigaPersona, Voce } from '@/componenti/RigaProdotto.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { esciDalFrigo, type Frigorifero, type PersonaDelFrigo, PERSONE_MASSIME, rimuoviPersona, rinominaFrigorifero } from '@/dati/frigorifero.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { Nome } from './Nome.tsx'

const TITOLO = 'mb-2.5 text-[1.375rem]'
/** Una sezione che non si è mai letta. Il perché è già scritto in cima al Profilo. */
export const QUANDO_TORNA = 'Si vede quando torna la rete.'
export const TITOLO_FINESTRA = 'text-[1.375rem] outline-none wrap-anywhere'

/** Ogni finestra tiene i dati di quando si è aperta: l'elenco si rilegge da sé e intanto può cambiare. */
type Aperta =
  | { cosa: 'nome'; nome: string }
  | { cosa: 'rimuovi'; persona: PersonaDelFrigo }
  | { cosa: 'esci'; erede: string | undefined }

export function IlTuoFrigo({ frigo, errore, riprova }: { frigo: Frigorifero | undefined; errore: unknown; riprova: () => void }) {
  const [aperta, apri] = useState<Aperta | null>(null)
  const chiudi = () => { apri(null) }, senzaRete = useSenzaRete()
  const insieme = frigo !== undefined && frigo.persone.length > 1
  return (
    <section aria-labelledby="il-frigo" className="max-w-colonna">
      <h2 id="il-frigo" className={TITOLO}>Il tuo frigo</h2>
      <div className="grid grid-cols-1 gap-3">
        {!frigo && senzaRete && <p>{QUANDO_TORNA}</p>}
        {!frigo && !senzaRete && !errore && <p role="status">Un momento.</p>}
        {!frigo && !senzaRete && Boolean(errore) && (
          <div className="grid justify-items-start gap-3">
            <p role="alert" className="font-semibold">{messaggioErrore(errore)}</p>
            <Bottone tipo="neutro" onClick={riprova}>Riprova</Bottone>
          </div>
        )}
        <Elenco>
          {frigo && (frigo.mio
            ? <Comando titolo={frigo.nome} sotto="Cambia nome" onApri={() => { apri({ cosa: 'nome', nome: frigo.nome }) }} />
            : <li><div className="flex min-h-15 items-center px-4 py-2"><strong className="min-w-0 font-semibold wrap-anywhere">{frigo.nome}</strong></div></li>)}
          {insieme && frigo.persone.map((p) => (
            <RigaPersona
              key={p.id}
              nome={p.nome}
              sotto={p.io ? (p.proprietario ? 'Tu, proprietario' : 'Tu') : p.proprietario ? 'Proprietario' : frigo.mio ? 'Rimuovi dal frigo' : undefined}
              onApri={frigo.mio && !p.io ? () => { apri({ cosa: 'rimuovi', persona: p }) } : undefined}
            />
          ))}
          <Voce a="/profilo/categorie" titolo="Le tue categorie" />
        </Elenco>
        {frigo && !insieme && <p>Ci sei solo tu. Se inviti chi vive con te, vedete gli stessi prodotti e la stessa lista della spesa.</p>}
        {frigo?.mio && frigo.persone.length >= PERSONE_MASSIME && <p>Il frigo è al completo: al massimo {PERSONE_MASSIME} persone.</p>}
        {frigo && !frigo.mio && <p className="wrap-anywhere">Per invitare o togliere qualcuno chiedi a {frigo.persone.find((p) => p.proprietario)?.nome}.</p>}
        {insieme && (
          <div className="grid justify-items-start">
            <Bottone tipo="neutro" onClick={() => { apri({ cosa: 'esci', erede: frigo.mio ? frigo.persone.find((p) => !p.io)?.nome : undefined }) }}>Esci dal frigo</Bottone>
          </div>
        )}
      </div>
      {aperta?.cosa === 'nome' && (
        <Finestra titolo="Il nome del frigo" onChiudi={chiudi}>
          <Nome titolo="Il nome del frigo" valore={aperta.nome} onSalva={async (n) => { await rinominaFrigorifero(n); return `Ora il frigo si chiama ${n}` }} />
        </Finestra>
      )}
      {aperta?.cosa === 'rimuovi' && (
        <Finestra titolo={`Rimuovi ${aperta.persona.nome} dal frigo?`} onChiudi={chiudi}>
          <Conferma titolo={`Rimuovi ${aperta.persona.nome} dal frigo?`} bottone="Rimuovi" azione={async () => { await rimuoviPersona(aperta.persona.id); return `${aperta.persona.nome} non è più nel frigo` }}>
            <p>Non vedrà più questi prodotti e riceverà un frigo nuovo e vuoto. Ciò che ha aggiunto resta qui. Gli inviti non ancora usati smettono di valere: per rientrare ne serve uno nuovo.</p>
          </Conferma>
        </Finestra>
      )}
      {aperta?.cosa === 'esci' && (
        <Finestra titolo="Esci dal frigo condiviso?" onChiudi={chiudi}>
          <Conferma titolo="Esci dal frigo condiviso?" bottone="Esci dal frigo" azione={async () => (await esciDalFrigo() === 'ok' ? 'Ora hai un frigo nuovo' : 'Nel frigo ci sei solo tu')}>
            <p>Il tuo account resta. I prodotti restano a chi c'è dentro; tu riparti da un frigo nuovo e vuoto; per tornare serve un invito.</p>
            {aperta.erede !== undefined && <p className="wrap-anywhere">{aperta.erede} diventa proprietario.</p>}
          </Conferma>
        </Finestra>
      )}
    </section>
  )
}

/** Una domanda con ciò che toglie. azione restituisce la frase con cui avvisare. */
function Conferma({ titolo, bottone, azione, children }: { titolo: string; bottone: string; azione: () => Promise<string>; children: ReactNode }) {
  const { chiudi } = useFinestra(), avvisa = useMessaggio()
  const [errore, segnala] = useState<string>()
  const [inCorso, segnaCorso] = useState(false)
  const esegui = async () => {
    if (inCorso) return
    segnala(undefined)
    segnaCorso(true)
    try {
      const fatto = await azione()
      await chiudi()
      avvisa(fatto)
    } catch (e) {
      segnala(messaggioErrore(e))
      segnaCorso(false)
    }
  }
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO_FINESTRA}>{titolo}</h2>
        {children}
        <p role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</p>
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={() => { void chiudi() }}>Annulla</Bottone>
        <Bottone tipo="elimina" rete onClick={() => { void esegui() }}>{inCorso ? 'Un momento…' : bottone}</Bottone>
      </BarraAzioni>
    </>
  )
}
