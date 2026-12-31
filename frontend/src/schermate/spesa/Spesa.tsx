import { type SubmitEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Bottone } from '@/componenti/Bottone.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Legame } from '@/componenti/Legame.tsx'
import { Lettura, NonAggiornato } from '@/componenti/Lettura.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Elenco } from '@/componenti/RigaProdotto.tsx'
import { useRiordino } from '@/componenti/riordina.ts'
import { Stato } from '@/componenti/Stato.tsx'
import { useCatalogo } from '@/dati/catalogo.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { useSenzaRete } from '@/dati/rete.ts'
import { aggiungiAllaSpesa, rimetti, segnaComprata, type Spesa as Dati, togliComprate, useSpesa } from '@/dati/spesa.ts'
import { MASSIMO_NOME, nomeVoce, voceCon, type VoceSpesa } from '@/dominio/spesa.ts'
import { calmo } from '@/lib/movimento.ts'

/** Prima si vede la riga che barra il nome, poi la voce scende tra le prese. */
const PAUSA = 340
const NUOVI: readonly string[] = []

export function Spesa() {
  const dati = useSpesa()
  return <Lettura dati={dati} titolo="Spesa" attesa="Apro la lista" guasto="Non riesco a leggere la lista"><Lista dati={dati} /></Lettura>
}

function Lista({ dati }: { dati: Dati }) {
  const { voci } = dati
  const avvisa = useMessaggio(), senzaRete = useSenzaRete(), avviso = useId()
  const riquadro = useRef<HTMLDivElement>(null), inArrivo = useRef<string | null>(null)
  /** Le voci appena toccate restano dov'erano ancora per un momento. */
  const [ferme, ferma] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [daPrendere, prese] = useMemo(() => {
    const presa = (v: VoceSpesa) => ferme.get(v.id) ?? v.comprata
    return [voci.filter((v) => !presa(v)), voci.filter(presa)] as const
  }, [voci, ferme])
  useRiordino(riquadro, prese, NUOVI)
  // Cambiando elenco la casella è un'altra: il fuoco va con lei.
  useLayoutEffect(() => {
    if (inArrivo.current === null) return
    riquadro.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(inArrivo.current)}"] input`)?.focus({ preventScroll: true })
    inArrivo.current = null
  }, [ferme])

  const segna = (v: VoceSpesa, comprata: boolean) => {
    ferma((f) => (f.has(v.id) ? f : new Map(f).set(v.id, !comprata)))
    setTimeout(() => {
      if (document.activeElement?.closest<HTMLElement>('[data-id]')?.dataset['id'] === v.id) inArrivo.current = v.id
      ferma((f) => new Map([...f].filter(([id]) => id !== v.id)))
    }, calmo() ? 0 : PAUSA)
    segnaComprata(v.id, comprata).catch((e: unknown) => { avvisa(messaggioErrore(e)) })
  }
  const togli = () => {
    document.querySelector('main')?.focus({ preventScroll: true })
    togliComprate().then((tolte) => {
      if (tolte.length === 0) return
      const ripristina = () => { rimetti(tolte).catch((e: unknown) => { avvisa(messaggioErrore(e), ripristina) }) }
      avvisa(tolte.length === 1 ? '1 voce tolta' : `${tolte.length} voci tolte`, ripristina)
    }).catch((e: unknown) => { avvisa(messaggioErrore(e)) })
  }

  const quante = voci.filter((v) => !v.comprata).length
  const riassunto = quante > 0 ? `${quante} ${quante === 1 ? 'cosa' : 'cose'} da prendere` : voci.length > 0 ? 'Hai preso tutto' : 'Niente da prendere'
  const riga = (v: VoceSpesa) => <Voce key={v.id} voce={v} ferma={senzaRete} onSegna={segna} />
  return (
    <>
      <Intestazione titolo="Spesa" stato={riassunto} annuncia><Nuova voci={voci} avviso={avviso} /></Intestazione>
      <NonAggiornato id={avviso} dati={dati} />
      <div ref={riquadro} className="spesa">
        {daPrendere.length > 0
          ? <Elenco>{daPrendere.map(riga)}</Elenco>
          : <Stato tipo="vuoto" {...(voci.length === 0 && { icone: ['pane', 'latte', 'mele'] })} titolo={voci.length === 0 ? 'La lista è vuota' : 'Hai preso tutto'} testo={senzaRete ? undefined : 'Scrivi qui sopra la prossima cosa da comprare.'} />}
        {prese.length > 0 && (
          <section aria-labelledby="prese">
            <div className="titolo-riga"><h2 id="prese" className="text-[1.375rem]">Prese</h2><fieldset disabled={senzaRete} className="contents"><Legame onClick={togli}>Togli le prese</Legame></fieldset></div>
            <Elenco>{prese.map(riga)}</Elenco>
          </section>
        )}
      </div>
    </>
  )
}

function Voce({ voce: v, ferma, onSegna }: { voce: VoceSpesa; ferma: boolean; onSegna: (v: VoceSpesa, comprata: boolean) => void }) {
  return (
    <li data-id={v.id}>
      <label>
        <input type="checkbox" checked={v.comprata} disabled={ferma} onChange={(e) => { onSegna(v, e.target.checked) }} />
        <span className="quadro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
        <IconaProdotto nome={v.nome} categoria={v.categoria} />
        <span className="min-w-0 flex-1 wrap-anywhere"><span className="barrata">{v.nome}</span></span>
      </label>
    </li>
  )
}

/** avviso: l'id della riga che dice perché non si può scrivere. */
function Nuova({ voci, avviso }: { voci: readonly VoceSpesa[]; avviso: string }) {
  const [testo, scrivi] = useState('')
  const catalogo = useCatalogo(), avvisa = useMessaggio(), campo = useRef<HTMLInputElement>(null), senzaRete = useSenzaRete()
  const perche = senzaRete ? avviso : undefined
  const invia = async (e: SubmitEvent) => {
    e.preventDefault()
    if (senzaRete) return
    // Il cursore resta qui: di solito se ne scrivono più d'una.
    campo.current?.focus()
    const nome = nomeVoce(testo)
    scrivi('')
    if (nome === '') return
    try {
      if (await aggiungiAllaSpesa(nome, catalogo.indovina(nome)) === 'gia_in_lista') avvisa(`${voceCon(voci, nome)?.nome ?? nome} è già in lista`)
    } catch (errore) {
      // Ciò che si era scritto torna nel campo, se intanto non si è scritto altro.
      scrivi((adesso) => adesso || nome)
      avvisa(messaggioErrore(errore))
    }
  }
  return (
    <form onSubmit={(e) => { void invia(e) }} className="nuova">
      {/* Solo da leggere, non spento: spegnendolo si perderebbe il cursore di chi stava scrivendo. */}
      <input ref={campo} type="text" aria-label="Aggiungi alla spesa" placeholder="Aggiungi alla spesa" maxLength={MASSIMO_NOME} autoComplete="off" enterKeyHint="done" readOnly={senzaRete} aria-describedby={perche} value={testo} onChange={(e) => { scrivi(e.target.value) }} />
      <Bottone tipo="conferma" type="submit" rete aria-describedby={perche}>Aggiungi</Bottone>
    </form>
  )
}
