import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Elenco, Voce } from '@/componenti/RigaProdotto.tsx'

const TITOLO = 'text-[1.375rem]'

export function Licenze() {
  return (
    <>
      <Intestazione titolo="Fonti e licenze" indietro={{ a: '/profilo', testo: 'Profilo' }} />
      <div className="grid max-w-colonna gap-7">
        <section className="grid gap-2.5">
          <h2 className={TITOLO}>Dati dei prodotti</h2>
          <p>Nome, marca e formato trovati con il codice a barre vengono da Open Food Facts, un archivio aperto scritto da volontari.</p>
          <Elenco>
            <Voce fuori a="https://world.openfoodfacts.org" titolo="Open Food Facts" />
            <Voce fuori a="https://opendatacommons.org/licenses/odbl/1-0/" titolo="Licenza dei dati" sotto="Open Database License (ODbL)" />
          </Elenco>
        </section>
        <section className="grid gap-2.5">
          <h2 className={TITOLO}>Programmi e caratteri</h2>
          <p>L'app usa programmi liberi scritti da altri e i caratteri Bricolage Grotesque e Atkinson Hyperlegible Next. L'aspetto di alcuni componenti riprende Kokonut UI e Arc UI.</p>
          <Elenco><Voce fuori a={`${import.meta.env.BASE_URL}licenze.txt`} titolo="Testi delle licenze" sotto="L'elenco completo, con gli autori" /></Elenco>
        </section>
      </div>
    </>
  )
}
