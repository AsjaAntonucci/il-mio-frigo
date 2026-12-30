import type { VocePasso } from '@/dominio/avanzamento.ts'

const A_VOCE = { attesa: 'da fare', ora: 'in corso', fatto: 'fatto', fermo: 'non riuscito' }

/** Barra e passi. Segue ciò che succede davvero: nessuna attesa aggiunta. */
export function Avanzamento({ voci }: { voci: readonly VocePasso[] }) {
  const fatte = voci.filter((v) => v.stato === 'fatto').length, adesso = voci.findLast((v) => v.stato !== 'attesa')
  return (
    <div className="grid gap-3">
      <progress aria-label="Avanzamento" max={voci.length} value={fatte + (adesso?.stato === 'ora' ? 0.4 : 0)} />
      <ul className="passi">
        {voci.map(({ testo, stato, nota }) => (
          <li key={testo} data-stato={stato}>
            <span className="tondo" aria-hidden="true">
              {(stato === 'fatto' || stato === 'fermo') && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={stato === 'fatto' ? 'm5 12.5 4.5 4.5L19 7.5' : 'M7 7l10 10M17 7 7 17'} /></svg>}
            </span>
            <b>{testo}<span className="sr-only">, {A_VOCE[stato]}{nota && ': '}</span></b>
            {nota && <small>{nota}</small>}
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">{adesso && (adesso.nota ? `${adesso.testo}: ${adesso.nota}` : adesso.testo)}</p>
    </div>
  )
}
