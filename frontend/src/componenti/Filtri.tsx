import { type ComponentProps, type CSSProperties, useId } from 'react'

export function CampoRicerca({ etichetta, ...resto }: Omit<ComponentProps<'input'>, 'className' | 'style' | 'type' | 'placeholder'> & { etichetta: string }) {
  return (
    <div className="cerca">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <input
        {...resto}
        type="search"
        aria-label={etichetta}
        placeholder={etichetta}
        autoComplete="off"
        enterKeyHint="search"
        className="min-h-12.5 w-full min-w-0 rounded-lg border-2 border-input bg-card py-2 pr-3 pl-12 text-foreground placeholder:text-muted-foreground placeholder:opacity-100"
      />
    </div>
  )
}

interface ProprietaScelta<T extends string> {
  legenda: string
  voci: readonly { valore: T; nome: string }[]
  scelta: T
  onCambia: (valore: T) => void
}
/** Una sola voce alla volta. Ciò che è selezionato non ha mai il colore di un pulsante. */
export function Scelta<T extends string>({ legenda, voci, scelta, onCambia }: ProprietaScelta<T>) {
  const gruppo = useId()
  const stile = { '--n': voci.length, '--i': voci.findIndex((v) => v.valore === scelta) } as CSSProperties
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legenda}</legend>
      <div className="scelta" style={stile}>
        {voci.map(({ valore, nome }) => (
          <label key={valore}>
            <input type="radio" name={gruppo} checked={valore === scelta} onChange={() => { onCambia(valore) }} className="absolute inset-0 size-full cursor-pointer opacity-0" />
            {nome}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
