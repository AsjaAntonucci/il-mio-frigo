import { useMemo, useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Grafico } from '@/componenti/Grafico.tsx'
import { IconaProdotto } from '@/componenti/IconaProdotto.tsx'
import { Intestazione } from '@/componenti/Intestazione.tsx'
import { Elenco, Voce } from '@/componenti/RigaProdotto.tsx'
import { useCatalogo } from '@/dati/catalogo.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { esci, useSessione } from '@/dati/sessione.tsx'
import { useSprechi } from '@/dati/sprechi.ts'
import { riassumiSprechi } from '@/dominio/sprechi.ts'
import { useOggi } from '@/lib/useOggi.ts'

const TITOLO = 'mb-2.5 text-[1.375rem]'

export function Profilo() {
  const { utente } = useSessione()
  const [errore, segnaErrore] = useState<string>()
  const esciOvunque = async () => {
    segnaErrore(undefined)
    const e = await esci('ovunque')
    if (e) segnaErrore(messaggioErrore(e))
  }
  return (
    <>
      <Intestazione titolo="Profilo" />
      <div className="grid grid-cols-1 gap-7">
        <Elenco>
          <li className="flex min-h-15 items-center gap-3 px-4 py-2">
            <span className="persona" aria-hidden="true">{Array.from(utente?.nome ?? '')[0]?.toUpperCase()}</span>
            <span className="min-w-0 wrap-anywhere"><strong className="font-semibold">{utente?.nome}</strong> <span className="block text-muted-foreground">{utente?.email}</span></span>
          </li>
          <Voce a="/profilo/categorie" titolo="Le tue categorie" />
          <Voce a="/profilo/licenze" titolo="Fonti e licenze" />
        </Elenco>
        <Sprechi />
        <div className="mb-5 grid justify-items-start gap-3">
          <Bottone tipo="neutro" onClick={() => { void esciOvunque() }}>Esci da tutti i dispositivi</Bottone>
          <p role="alert" className="font-semibold text-scaduto empty:hidden">{errore}</p>
        </div>
      </div>
      <BarraAzioni>
        <Bottone tipo="neutro" onClick={() => { void esci('qui') }}>Esci</Bottone>
      </BarraAzioni>
    </>
  )
}

function Sprechi() {
  const oggi = useOggi(), catalogo = useCatalogo()
  const { righe, errore, riprova } = useSprechi(oggi)
  const dati = useMemo(() => righe && riassumiSprechi(righe, oggi, catalogo), [righe, oggi, catalogo])
  return (
    <section aria-labelledby="sprechi" className="max-w-colonna">
      <h2 id="sprechi" className={TITOLO}>Prodotti buttati</h2>
      {dati && righe?.length === 0 && <p>Ancora niente da mostrare. Quando segni un prodotto come consumato o buttato, qui vedi quanti ne finiscono nella spazzatura.</p>}
      {!dati && !errore && <p role="status">Un momento.</p>}
      {errore && (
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
