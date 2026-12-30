import { type ChangeEvent, useId, useRef, useState } from 'react'
import { dataBreve, dataEstesa, type DataIso, dataValida } from '@/dominio/date.ts'
import { componiScadenza, leggiScadenza, scriviScadenza } from '@/dominio/scadenza.ts'
import { Legame } from './Legame.tsx'

interface Proprieta {
  valore: DataIso | null
  stimata: boolean
  /** Quella proposta a chi non trova la data sulla confezione. */
  tipica: DataIso
  oggi: DataIso
  onCambia: (data: DataIso | null, stimata: boolean) => void
  errore?: string | undefined
  /** Vero se il cursore parte da qui. */
  fuoco?: boolean
}

/** Si scrive con i soli numeri, oppure si sceglie dal calendario del telefono. Parte vuota: la data la decide chi legge la confezione. */
export function CampoScadenza({ valore, stimata, tipica, oggi, onCambia, errore, fuoco = false }: Proprieta) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null), calendario = useRef<HTMLInputElement>(null)
  const [testo, scrivi] = useState(valore ? scriviScadenza(valore) : '')
  const letta = leggiScadenza(testo), data = 'data' in letta ? letta.data : null
  // Cambiata da fuori (data tipica, calendario, bozza ripresa): il testo la segue.
  const [vista, segnaVista] = useState(valore)
  if (valore !== vista) {
    segnaVista(valore)
    if (valore !== data) scrivi(valore ? scriviScadenza(valore) : '')
  }
  const cambia = (e: ChangeEvent<HTMLInputElement>) => {
    const { value, selectionStart } = e.target, tipo = (e.nativeEvent as InputEvent).inputType as string | undefined
    // Le barre si mettono solo scrivendo in fondo: chi corregge o cancella non se le vede ricomparire né si sposta il cursore.
    const inFondo = selectionStart === null || selectionStart >= value.length
    const cancella = tipo ? tipo.startsWith('delete') : value.length < testo.length
    const nuovo = !inFondo ? value : cancella ? value.replace(/\D+$/, '') : componiScadenza(value)
    scrivi(nuovo)
    const l = leggiScadenza(nuovo)
    onCambia('data' in l ? l.data : null, false)
  }
  const metti = (d: DataIso, daTipica: boolean) => { scrivi(scriviScadenza(d)); onCambia(d, daTipica) }
  const apri = () => {
    try { calendario.current?.showPicker() } catch { calendario.current?.focus() }
  }

  const sbaglio = 'errore' in letta ? 'Questa data non esiste. Ricontrolla i numeri.' : errore && testo ? 'Data incompleta. Scrivi giorno, mese e anno.' : errore
  const esito = data === null ? '' : `${'data' in letta && letta.soloMese ? 'Fine mese: ' : ''}${dataEstesa(data)}${stimata ? ', data stimata' : data < oggi ? '. Già scaduto' : ''}`
  return (
    <div className="scadenza flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">Scadenza</label>
      <div className="relative">
        <input ref={campo} id={id} data-fuoco={fuoco ? '' : undefined} type="text" name="scadenza" inputMode="numeric" autoComplete="off" placeholder="gg/mm/aa" maxLength={12} value={testo} onChange={cambia} onBlur={() => { scrivi(componiScadenza(testo)) }} aria-invalid={sbaglio ? true : undefined} aria-describedby={`${id}-errore ${id}-esito`} />
        <button type="button" aria-label="Scegli dal calendario" onClick={apri}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[26px]"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8.5 3v4M15.5 3v4" /></svg>
        </button>
        <input ref={calendario} type="date" tabIndex={-1} aria-label="Calendario" aria-hidden="true" min="2000-01-01" max="2100-12-31" value={data ?? ''} onChange={(e) => { if (dataValida(e.target.value) && e.target.value >= '2000-01-01' && e.target.value <= '2100-12-31') metti(e.target.value, false) }} />
      </div>
      <p id={`${id}-errore`} className="font-semibold text-scaduto empty:hidden">{sbaglio}</p>
      <p id={`${id}-esito`} role="status" className="min-h-[1.5em]">{esito}</p>
      <div><Legame onClick={() => { metti(tipica, true) }}>Non la trovi? Usa la data tipica: {dataBreve(tipica)}</Legame></div>
    </div>
  )
}
