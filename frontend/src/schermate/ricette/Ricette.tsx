import { useMemo } from 'react'
import { Link } from 'react-router'
import { Cartellino } from '@/componenti/Cartellino.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Lettura, NonAggiornato } from '@/componenti/Lettura.tsx'
import { Stato } from '@/componenti/Stato.tsx'
import { useArticoli } from '@/dati/articoli.ts'
import { useCatalogo } from '@/dati/catalogo.ts'
import { type DataIso, giorniTra, statoScadenza } from '@/dominio/date.ts'
import { classificaRicette, daComprare, RICETTE, type RicettaPossibile } from '@/dominio/ricette.ts'
import { useOggi } from '@/lib/useOggi.ts'

export function Ricette() {
  const dati = useArticoli(), oggi = useOggi(), catalogo = useCatalogo()
  const possibili = useMemo(() => classificaRicette(RICETTE, dati.articoli, oggi, catalogo), [dati.articoli, oggi, catalogo])
  const niente = possibili.length === 0
  // Se non ce n'è nessuna adatta si vedono tutte, per farsi un'idea.
  const elenco: readonly RicettaPossibile[] = niente ? RICETTE.map((ricetta) => ({ ricetta, usa: [], mancano: [...ricetta.basi] })) : possibili
  return (
    <Lettura dati={dati} titolo="Ricette" attesa="Guardo che cosa c'è nel frigo" guasto="Non riesco a vedere il frigo">
      <Intestazione titolo="Ricette" stato="Prima quelle che salvano ciò che scade" />
      <NonAggiornato dati={dati} />
      {niente && <Stato tipo="vuoto" titolo="Ancora niente da cucinare" testo="Con ciò che c'è nel frigo non esce nessuna di queste ricette. Eccole tutte: quello che manca puoi metterlo nella spesa." />}
      <ul className="ricette">{elenco.map((x) => <li key={x.ricetta.id}><Scheda {...x} oggi={oggi} /></li>)}</ul>
    </Lettura>
  )
}

function Scheda({ ricetta, usa, mancano, oggi }: RicettaPossibile & { oggi: DataIso }) {
  const catalogo = useCatalogo()
  return (
    <Link to={`/ricette/${ricetta.id}`} className="ricetta-voce">
      <span className="intesta"><h2 className="text-[1.375rem]">{ricetta.nome}</h2><b>{ricetta.minuti} min</b></span>
      <span className="manca">{mancano.length > 0 ? `Ti manca: ${mancano.map((b) => daComprare(b, catalogo).nome).join(', ').toLowerCase()}` : 'Hai tutto'}</span>
      {usa.length > 0 && (
        <span className="usa" data-stato={usa.some((a) => statoScadenza(a.scadenza, oggi) === 'presto') ? 'presto' : 'bene'}>
          {usa.map((a) => (
            <span key={a.id} className="poggia">
              <IconaProdotto nome={a.nome} categoria={a.categoria} icona={a.icona} misura="ripiano" />
              <span className="costa"><span className="sr-only">Usa {a.nome}. </span>{giorniTra(oggi, a.scadenza) <= 14 && <Cartellino scadenza={a.scadenza} oggi={oggi} />}</span>
            </span>
          ))}
        </span>
      )}
    </Link>
  )
}
