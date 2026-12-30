import { useId, useLayoutEffect, useRef } from 'react'
import { muovi } from '@/lib/movimento.ts'

interface Proprieta { etichetta: string; valore: number; min: number; max: number; onCambia: (valore: number) => void }

/** Un numero piccolo, con meno e più. Al limite il pulsante si ferma ma tiene il fuoco. */
export function Quantita({ etichetta, valore, min, max, onCambia }: Proprieta) {
  const id = useId()
  const numero = useRef<HTMLOutputElement>(null)
  const prima = useRef(valore)
  useLayoutEffect(() => {
    const verso = Math.sign(valore - prima.current)
    prima.current = valore
    if (verso !== 0 && numero.current) void muovi(numero.current, [{ transform: `translateY(${verso * 10}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 0.18)
  }, [valore])
  const pulsante = (passo: 1 | -1, nome: string, disegno: string) => {
    const fermo = passo < 0 ? valore <= min : valore >= max
    return (
      <button type="button" aria-label={nome} aria-disabled={fermo} onClick={() => { if (!fermo) onCambia(valore + passo) }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true" className="size-6"><path d={disegno} /></svg>
      </button>
    )
  }
  return (
    <div role="group" aria-labelledby={id} className="grid justify-items-start gap-1.5">
      <span id={id} className="font-semibold">{etichetta}</span>
      <div className="quantita">
        {pulsante(-1, 'Uno in meno', 'M5 12h14')}
        <output ref={numero}>{valore}</output>
        {pulsante(1, 'Uno in più', 'M12 5v14M5 12h14')}
      </div>
    </div>
  )
}
