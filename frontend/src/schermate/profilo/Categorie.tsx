import { useId, useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { Finestra, useFinestra } from '@/componenti/Finestra.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { NonAggiornato } from '@/componenti/Lettura.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Elenco, Riga } from '@/componenti/RigaProdotto.tsx'
import { NuovaCategoria } from '@/componenti/SceltaCategoria.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import { useArticoli } from '@/dati/articoli.ts'
import { useCatalogo } from '@/dati/catalogo.ts'
import { eliminaCategoria, rinominaCategoria, useCategorieMie } from '@/dati/categorie.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { CATALOGO, type CategoriaMia, NOMI_POSTI } from '@/dominio/categorie.ts'

const TITOLO = 'text-[1.375rem] outline-none wrap-anywhere'

export function Categorie() {
  const dati = useCategorieMie(), { mie, stato, errore, riprova } = dati
  const senzaRete = useSenzaRete(), avviso = useId(), lette = stato === 'pronto' || stato === 'vecchio'
  const [aperta, apri] = useState<CategoriaMia | 'nuova' | null>(null)
  const chiudi = () => { apri(null) }
  // Contenitore misurato, come in Profilo.
  return (
    <div className="@container flex flex-1 flex-col">
      <Intestazione titolo="Le tue categorie" indietro={{ a: '/profilo', testo: 'Profilo' }} stato={lette && mie.length > 0 ? `${mie.length} ${mie.length === 1 ? 'categoria' : 'categorie'}` : undefined} />
      <NonAggiornato id={avviso} dati={dati} />
      {stato === 'attesa' && <Stato tipo="caricamento" titolo="Leggo le categorie" testo="Un momento." />}
      {stato === 'errore' && <Stato tipo="errore" titolo="Non riesco a leggere le categorie" testo={messaggioErrore(errore)} azione={<Bottone tipo="conferma" onClick={riprova}>Riprova</Bottone>} />}
      {lette && (mie.length === 0
        ? <Stato tipo="vuoto" icone={['miele', 'pane', 'formaggio']} titolo="Non ne hai ancora create" testo={`Le ${CATALOGO.tutte.length} dell'app ci sono sempre.${senzaRete ? '' : " Se te ne serve un'altra, creala qui."}`} />
        : (
          <>
            <Elenco>
              {mie.map((c) => (
                <Riga key={c.chiave} nome={c.nome} sotto={`${NOMI_POSTI[c.posto]}, ${c.giorni} ${c.giorni === 1 ? 'giorno' : 'giorni'}`} icona={c.icona} onApri={() => { apri(c) }} />
              ))}
            </Elenco>
            <div className="h-5 flex-none" />
          </>
        ))}
      {lette && <BarraAzioni detto={avviso}><Bottone tipo="conferma" rete onClick={() => { apri('nuova') }}>Nuova categoria</Bottone></BarraAzioni>}
      {aperta === 'nuova' && <Finestra titolo="Nuova categoria" onChiudi={chiudi}><Nuova /></Finestra>}
      {aperta && aperta !== 'nuova' && <Finestra titolo={aperta.nome} onChiudi={chiudi}><Rinomina categoria={aperta} /></Finestra>}
    </div>
  )
}

function Nuova() {
  const { chiudi } = useFinestra(), avvisa = useMessaggio()
  return <NuovaCategoria nome="" onAnnulla={() => { void chiudi() }} onFatta={() => { void chiudi().then(() => { avvisa('Categoria pronta') }) }} />
}

function Rinomina({ categoria: c }: { categoria: CategoriaMia }) {
  const { vai, chiudi } = useFinestra(), avvisa = useMessaggio(), catalogo = useCatalogo()
  const [nome, scrivi] = useState(c.nome)
  const [errore, segnala] = useState<string>()
  const [inCorso, segnaCorso] = useState(false)
  const invia = async () => {
    const scritto = nome.replace(/\s+/g, ' ').trim(), gia = catalogo.conNome(scritto)
    if (!scritto || (gia && gia.chiave !== c.chiave)) { segnala(gia ? `Esiste già: ${gia.nome}.` : 'Scrivi il nome della categoria.'); return }
    if (scritto === c.nome) { void chiudi(); return }
    segnaCorso(true)
    try {
      await rinominaCategoria(c.chiave, scritto)
      await chiudi()
      avvisa(`Ora si chiama ${scritto}`)
    } catch (e) {
      segnala(messaggioErrore(e))
      segnaCorso(false)
    }
  }
  return (
    <form noValidate className="contents" aria-busy={inCorso} onSubmit={(e) => { e.preventDefault(); if (!inCorso) void invia() }}>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>{c.nome}</h2>
        <Campo etichetta="Nome" autoComplete="off" maxLength={40} value={nome} errore={errore} onChange={(e) => { scrivi(e.target.value); segnala(undefined) }} />
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={() => { void chiudi() }}>Annulla</Bottone>
        <Bottone tipo="elimina" rete onClick={() => { vai('Elimina categoria', <Elimina categoria={c} />) }}>Elimina</Bottone>
        <Bottone tipo="conferma" type="submit" rete>{inCorso ? 'Un momento…' : 'Salva'}</Bottone>
      </BarraAzioni>
    </form>
  )
}

function Elimina({ categoria: c }: { categoria: CategoriaMia }) {
  const { torna, chiudi } = useFinestra(), avvisa = useMessaggio()
  const { articoli, stato } = useArticoli()
  // Finché l'elenco nuovo non c'è non si dice un numero: qui non si torna indietro.
  const n = stato !== 'pronto' ? null : articoli.filter((a) => a.categoria === c.chiave).length
  const [errore, segnala] = useState<string>()
  const [inCorso, segnaCorso] = useState(false)
  const elimina = async () => {
    if (inCorso) return
    segnaCorso(true)
    try {
      await eliminaCategoria(c.chiave)
      await chiudi()
      avvisa(`${c.nome}: eliminata`)
    } catch (e) {
      segnala(messaggioErrore(e))
      segnaCorso(false)
    }
  }
  return (
    <>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className={TITOLO}>Elimini {c.nome}?</h2>
        <p>{n === null ? 'I prodotti che la usano passano ad Altro.' : n === 0 ? 'Nessun prodotto la usa.' : n === 1 ? 'Il prodotto che la usa passa ad Altro.' : `I ${n} prodotti che la usano passano ad Altro.`} Non si può annullare.</p>
        <p role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</p>
      </div>
      <BarraAzioni><Bottone tipo="annulla" onClick={torna}>Annulla</Bottone><Bottone tipo="elimina" rete onClick={() => { void elimina() }}>Elimina</Bottone></BarraAzioni>
    </>
  )
}
