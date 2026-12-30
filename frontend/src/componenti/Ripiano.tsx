import type { Articolo } from '@/dominio/articolo.ts'
import { type DataIso, GIORNI_PRESTO, type StatoScadenza, statoScadenza } from '@/dominio/date.ts'
import { Cartellino } from './Cartellino.tsx'
import { IconaProdotto } from './IconaProdotto.tsx'

const TESTI: Record<StatoScadenza, { titolo: string; nota: string }> = {
  scaduto: { titolo: 'Scaduti', nota: 'Da controllare o buttare' },
  presto: { titolo: 'Scade presto', nota: `Entro ${GIORNI_PRESTO} giorni` },
  bene: { titolo: 'Più avanti', nota: `Dopo ${GIORNI_PRESTO} giorni` },
}
const { compare } = new Intl.Collator('it')
const perScadenza = (a: Articolo, b: Articolo) =>
  a.scadenza < b.scadenza ? -1 : a.scadenza > b.scadenza ? 1 : compare(a.nome, b.nome)

interface Proprieta {
  stato: StatoScadenza
  /** Tutti i prodotti da mostrare: ogni ripiano prende da solo i suoi. */
  articoli: readonly Articolo[]
  oggi: DataIso
  onApri: (articolo: Articolo) => void
}

export function Ripiano({ stato, articoli, oggi, onApri }: Proprieta) {
  const suoi = articoli.filter((a) => statoScadenza(a.scadenza, oggi) === stato).sort(perScadenza)
  if (suoi.length === 0 && stato !== 'presto') return null
  const { titolo, nota } = TESTI[stato]
  return (
    <section data-stato={stato} className="ripiano">
      <header className="mb-4 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[1.375rem]">{titolo}</h2>
        <p>{suoi.length > 0 ? nota : `Niente nei prossimi ${GIORNI_PRESTO} giorni`}</p>
      </header>
      {suoi.length > 0 && (
        <ul className="merce">
          {suoi.map((a) => <li key={a.id} data-id={a.id}><InPiedi articolo={a} oggi={oggi} onApri={onApri} /></li>)}
        </ul>
      )}
    </section>
  )
}

function InPiedi({ articolo: a, oggi, onApri }: { articolo: Articolo } & Pick<Proprieta, 'oggi' | 'onApri'>) {
  const pezzi = a.quantita > 1 && `${a.quantita} pezzi`
  return (
    <button type="button" onClick={() => { onApri(a) }} className="group flex size-full cursor-pointer flex-col items-stretch text-left">
      <span className="poggia"><IconaProdotto nome={a.nome} categoria={a.categoria} icona={a.icona} misura="ripiano" /></span>
      <span className="costa"><Cartellino scadenza={a.scadenza} oggi={oggi} /></span>
      <span className="block px-1.5 pt-2 wrap-anywhere">
        <strong className="line-clamp-3 leading-tight font-semibold underline-offset-3 group-hover:underline">{a.nome}</strong>
        {/* Una marca lunghissima si accorcia, i pezzi si leggono sempre. */}
        {(a.marca || pezzi) && (
          <span className="mt-0.5 flex flex-wrap gap-x-1 text-[0.9375rem] leading-snug">
            {a.marca && <span className="line-clamp-2">{a.marca}{pezzi && ','}</span>}{' '}
            {pezzi && <span className="whitespace-nowrap">{pezzi}</span>}
          </span>
        )}
        {a.stimata && <>{' '}<span className="mt-0.5 block text-[0.9375rem] leading-snug">Data stimata</span></>}
      </span>
    </button>
  )
}
