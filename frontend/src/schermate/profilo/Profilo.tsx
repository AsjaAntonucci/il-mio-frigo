import { useId, useMemo, useRef, useState } from 'react'
import { BarraAzioni, SOLO_GUARDARE } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Finestra, useFinestra } from '@/componenti/Finestra.tsx'
import { Grafico } from '@/componenti/Grafico.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Comando, Elenco, RigaPersona, Voce } from '@/componenti/RigaProdotto.tsx'
import { useCatalogo } from '@/dati/catalogo.ts'
import { dati31 } from '@/dati/copia31.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { leggiMieiDati, PERSONE_MASSIME, rinominaPersona, useFrigorifero } from '@/dati/frigorifero.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { esci, useSessione } from '@/dati/sessione.tsx'
import { useSprechi } from '@/dati/sprechi.ts'
import { riassumiSprechi } from '@/dominio/sprechi.ts'
import { useOggi } from '@/lib/useOggi.ts'
import { prodottiESpesa } from '../accesso/Importa.tsx'
import { IlTuoFrigo, QUANDO_TORNA, TITOLO_FINESTRA } from './Frigorifero.tsx'
import { Invita } from './Invita.tsx'
import { Nome } from './Nome.tsx'

const TITOLO = 'mb-2.5 text-[1.375rem]'

export function Profilo() {
  const { utente } = useSessione()
  const { frigo, errore, riprova } = useFrigorifero()
  const [nomeAperto, apriNome] = useState(false)
  const [invito, apriInvito] = useState(false)
  const [uscita, chiediUscita] = useState(false)
  const senzaRete = useSenzaRete(), avviso = useId()
  // Contenitore misurato: con il testo molto ingrandito la barra non resta fissa e i pulsanti vanno uno sotto l'altro.
  return (
    <div className="@container flex flex-1 flex-col">
      <Intestazione titolo="Profilo" />
      <p id={avviso} role="status" className="mb-4 font-semibold empty:hidden">{senzaRete && SOLO_GUARDARE}</p>
      <div className="grid grid-cols-1 gap-7">
        <Elenco>
          <RigaPersona nome={utente?.nome ?? ''} sotto={utente?.email} onApri={() => { apriNome(true) }} />
        </Elenco>
        <IlTuoFrigo frigo={frigo} errore={errore} riprova={riprova} />
        <Sprechi />
        <Account avviso={avviso} />
      </div>
      {nomeAperto && (
        <Finestra titolo="Il tuo nome" onChiudi={() => { apriNome(false) }}>
          <Nome titolo="Il tuo nome" valore={utente?.nome ?? ''} onSalva={async (n) => { await rinominaPersona(n); return `Ora ti chiami ${n}` }} />
        </Finestra>
      )}
      {/* Resta aperta anche se intanto il frigo si riempie: deve poter dire chi è entrato. */}
      {invito && frigo && <Invita frigo={frigo} onChiudi={() => { apriInvito(false) }} />}
      {uscita && <Finestra titolo="Esci senza rete?" onChiudi={() => { chiediUscita(false) }}><EsciSenzaRete /></Finestra>}
      <BarraAzioni detto={avviso}>
        <Bottone tipo="neutro" onClick={() => { if (senzaRete) chiediUscita(true); else void esci('qui') }}>Esci</Bottone>
        {frigo?.mio && frigo.persone.length < PERSONE_MASSIME && <Bottone tipo="conferma" rete onClick={() => { apriInvito(true) }}>Invita una persona</Bottone>}
      </BarraAzioni>
    </div>
  )
}

/** Uscendo si perde la copia del frigo, e finché manca la rete non si rientra: meglio chiederlo. */
function EsciSenzaRete() {
  const { chiudi } = useFinestra()
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO_FINESTRA}>Esci senza rete?</h2>
        <p>Per rientrare serve la rete: fino ad allora non vedi più il frigo.</p>
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={() => { void chiudi() }}>Annulla</Bottone>
        <Bottone tipo="neutro" onClick={() => { void esci('qui') }}>Esci</Bottone>
      </BarraAzioni>
    </>
  )
}

/** avviso: l'id della riga in alto che dice perché un pulsante è spento. */
function Account({ avviso }: { avviso: string }) {
  const oggi = useOggi(), avvisa = useMessaggio(), senzaRete = useSenzaRete()
  const [errore, segnaErrore] = useState<string>()
  const scaricando = useRef(false)
  const [vecchi] = useState(dati31)
  const esciOvunque = async () => {
    segnaErrore(undefined)
    const e = await esci('ovunque')
    if (e) segnaErrore(messaggioErrore(e))
  }
  const scarica = async () => {
    if (scaricando.current) return
    scaricando.current = true
    segnaErrore(undefined)
    try {
      const indirizzo = URL.createObjectURL(new Blob([await leggiMieiDati()], { type: 'application/json' }))
      const file = document.createElement('a')
      file.href = indirizzo
      file.download = `il-mio-frigo-${oggi}.json`
      file.click()
      // Non subito: Safari legge il file dopo il tocco.
      setTimeout(() => { URL.revokeObjectURL(indirizzo) }, 60_000)
      avvisa('Dati scaricati')
    } catch (e) {
      segnaErrore(messaggioErrore(e))
    } finally {
      scaricando.current = false
    }
  }
  return (
    <section aria-labelledby="account" className="mb-5 max-w-colonna">
      <h2 id="account" className={TITOLO}>Il tuo account</h2>
      <div className="grid grid-cols-1 gap-3">
        <Elenco>
          <Voce a="/profilo/password" titolo="Cambia password" />
          {vecchi && <Voce a="/importa" titolo="Copia i prodotti della 3.1" sotto={`${prodottiESpesa(vecchi.articoli.length, vecchi.spesa.length) || 'Consumi e sprechi'} su questo dispositivo`} />}
          <Comando titolo="Scarica i miei dati" sotto="Prodotti, spesa, consumi e sprechi" onApri={() => { void scarica() }} />
          <Voce a="/profilo/privacy" titolo="Privacy" sotto="Che cosa si salva e dove" />
          <Voce a="/profilo/licenze" titolo="Fonti e licenze" />
          <Voce a="/profilo/elimina" titolo="Elimina account" />
        </Elenco>
        <div className="grid justify-items-start gap-3">
          {/* Tra le due azioni che possono non riuscire: sotto il pulsante sembrerebbe solo suo. */}
          <p role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</p>
          <Bottone tipo="neutro" rete aria-describedby={senzaRete ? avviso : undefined} onClick={() => { void esciOvunque() }}>Esci da tutti i dispositivi</Bottone>
        </div>
      </div>
    </section>
  )
}

function Sprechi() {
  const oggi = useOggi(), catalogo = useCatalogo(), senzaRete = useSenzaRete()
  const { righe, errore, riprova } = useSprechi(oggi)
  const dati = useMemo(() => righe && riassumiSprechi(righe, oggi, catalogo), [righe, oggi, catalogo])
  return (
    <section aria-labelledby="sprechi" className="max-w-colonna">
      <h2 id="sprechi" className={TITOLO}>Prodotti buttati</h2>
      {dati && righe?.length === 0 && <p>Ancora niente da mostrare. Quando segni un prodotto come consumato o buttato, qui vedi quanti ne finiscono nella spazzatura.</p>}
      {!dati && senzaRete && <p>{QUANDO_TORNA}</p>}
      {!dati && !senzaRete && !errore && <p role="status">Un momento.</p>}
      {errore && !senzaRete && (
        <div className="grid justify-items-start gap-3">
          <p role="alert" className="font-semibold">{messaggioErrore(errore)}</p>
          <Bottone tipo="neutro" onClick={riprova}>Riprova</Bottone>
        </div>
      )}
      {dati && righe && righe.length > 0 && (
        <>
          <Grafico mesi={dati.mesi} />
          {dati.piuButtate.length > 0 && (
            <>
              <h3 className="mt-5 mb-2.5 text-lg">Ciò che butti di più</h3>
              <Elenco>
                {dati.piuButtate.map((c) => (
                  <li key={c.categoria} className="flex min-h-15 items-center gap-3 px-3 py-2">
                    <IconaProdotto nome="" categoria={c.categoria} />
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                      <strong className="min-w-0 flex-[1_1_7rem] font-semibold wrap-anywhere">{c.nome}</strong>{' '}
                      <span>{c.quantita} {c.quantita === 1 ? 'pezzo' : 'pezzi'}</span>
                    </span>
                  </li>
                ))}
              </Elenco>
            </>
          )}
        </>
      )}
    </section>
  )
}
