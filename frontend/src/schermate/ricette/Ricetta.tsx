import { useRef } from 'react'
import { Link, useParams } from 'react-router'
import { BottoneSolo } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { NonAggiornato } from '@/componenti/Lettura.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { Elenco } from '@/componenti/RigaProdotto.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import { useArticoli } from '@/dati/articoli.ts'
import { useCatalogo } from '@/dati/catalogo.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { aggiungiAllaSpesa, useSpesa } from '@/dati/spesa.ts'
import type { Base } from '@/dominio/categorie.ts'
import { etichettaScadenza } from '@/dominio/date.ts'
import { classificaRicette, daComprare, type Ricetta as Dati, RICETTE, serveA } from '@/dominio/ricette.ts'
import { useOggi } from '@/lib/useOggi.ts'

const INDIETRO = { a: '/ricette', testo: 'Torna alle ricette' }

export function Ricetta() {
  const { id } = useParams()
  const ricetta = RICETTE.find((r) => r.id === id)
  if (ricetta) return <Pagina ricetta={ricetta} />
  return (
    <>
      <Intestazione titolo="Ricette" />
      <Stato tipo="vuoto" titolo="Ricetta non trovata" testo="Forse l'indirizzo è sbagliato." azione={<Bottone tipo="conferma" asChild><Link to="/ricette">Tutte le ricette</Link></Bottone>} />
    </>
  )
}

function Pagina({ ricetta }: { ricetta: Dati }) {
  const frigo = useArticoli()
  return (
    <>
      <Intestazione titolo={ricetta.nome} indietro={INDIETRO}><p className="tempo">{ricetta.minuti} minuti</p></Intestazione>
      <NonAggiornato dati={frigo} />
      <div className="due-colonne">
        <div className="grid grid-cols-1 content-start gap-7">
          <section>
            <h2 className="mb-2.5 text-[1.375rem]">Ingredienti</h2>
            <ul className="dosi">{ricetta.ingredienti.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
          {/* La ricetta si legge anche se il frigo non si riesce ad aprire. */}
          {(frigo.stato === 'pronto' || frigo.stato === 'vecchio') && <NelFrigo ricetta={ricetta} articoli={frigo.articoli} />}
        </div>
        <section>
          <h2 className="mb-4 text-[1.375rem]">Procedimento</h2>
          <ol className="cottura">{ricetta.passi.map((p) => <li key={p}><p>{p}</p></li>)}</ol>
        </section>
      </div>
    </>
  )
}

function NelFrigo({ ricetta, articoli }: { ricetta: Dati } & Pick<ReturnType<typeof useArticoli>, 'articoli'>) {
  const oggi = useOggi(), catalogo = useCatalogo(), avvisa = useMessaggio()
  const { voci, stato } = useSpesa()
  const titolo = useRef<HTMLHeadingElement>(null)
  const usa = classificaRicette([ricetta], articoli, oggi, catalogo)[0]?.usa ?? []
  const righe = ricetta.basi.map((b) => ({ b, mio: usa.find((a) => catalogo.di(a.categoria).base === b), ...daComprare(b, catalogo) }))
  const nellaSpesa = (b: Base) => voci.some((v) => !v.comprata && serveA(v.categoria, b, catalogo))
  const daMettere = righe.filter((r) => !r.mio && !nellaSpesa(r.b))
  const metti = async () => {
    titolo.current?.focus({ preventScroll: true })
    try {
      await Promise.all(daMettere.map((r) => aggiungiAllaSpesa(r.nome, r.categoria)))
      avvisa(daMettere.length === 1 ? `${daMettere[0]?.nome ?? ''}: nella spesa` : `${daMettere.length} cose messe nella spesa`)
    } catch (e) { avvisa(messaggioErrore(e)) }
  }
  return (
    <section aria-labelledby="nel-frigo">
      <h2 ref={titolo} id="nel-frigo" tabIndex={-1} className="mb-2.5 text-[1.375rem] outline-none">Nel tuo frigo</h2>
      <Elenco>
        {righe.map(({ b, mio, nome, categoria }) => (
          <li key={b} className="flex min-h-15 items-center gap-3 px-3 py-2">
            <IconaProdotto nome={mio?.nome ?? nome} categoria={mio?.categoria ?? categoria} icona={mio?.icona ?? null} />
            <span className="min-w-0 wrap-anywhere"><strong className="font-semibold">{mio?.nome ?? nome}</strong> <span className="block text-muted-foreground">{mio ? `Scadenza: ${etichettaScadenza(mio.scadenza, oggi).toLowerCase()}` : nellaSpesa(b) ? 'È nella spesa' : "Non ce l'hai"}</span></span>
          </li>
        ))}
      </Elenco>
      {/* Finché non si sa che cosa c'è già nella lista non si offre di aggiungere. */}
      {stato !== 'attesa' && daMettere.length > 0 && <div className="mt-3.5"><BottoneSolo tipo="conferma" onClick={() => { void metti() }}>Metti nella spesa: {daMettere.map((r) => r.nome.toLowerCase()).join(', ')}</BottoneSolo></div>}
    </section>
  )
}
