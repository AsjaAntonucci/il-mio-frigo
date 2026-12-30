import { createContext, type KeyboardEvent, type ReactNode, type SyntheticEvent, use, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DURATE, muovi } from '@/lib/movimento.ts'

interface Comandi {
  /** Una schermata sopra quella aperta, nella stessa finestra. Sotto resta tutto com'era, anche ciò che è già scritto. */
  vai: (titolo: string, vista: ReactNode) => void
  torna: () => void
  /** Chiude con il movimento, poi avvisa chi l'ha aperta; con "poi" fa quello, al suo posto. */
  chiudi: (poi?: () => void) => Promise<void>
}
interface Sopra { id: number; titolo: string; vista: ReactNode; fuoco: Element | null; altezza: number }

const Contesto = createContext<Comandi | null>(null)
export function useFinestra(): Comandi {
  const c = use(Contesto)
  if (!c) throw new Error('useFinestra va usata dentro <Finestra>')
  return c
}

/** Un contenuto che prende il posto di un altro nella stessa finestra. Va dato con una key diversa: si riparte dall'alto e il fuoco va a data-fuoco. */
export function Passaggio({ children }: { children: ReactNode }) {
  const riquadro = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const r = riquadro.current, d = r?.closest('dialog')
    // Il primo contenuto si apre insieme alla finestra, che al fuoco pensa da sé.
    if (!r || !d?.open) return
    d.scrollTop = 0
    ;(r.querySelector<HTMLElement>('[data-fuoco]') ?? d).focus(SENZA_SCORRERE)
    void muovi(r, [{ transform: 'translateX(28px)', opacity: 0 }, { transform: 'none', opacity: 1 }], DURATE.normale)
  }, [])
  return <div ref={riquadro} className="flex flex-1 flex-col">{children}</div>
}

const largo = () => window.matchMedia('(width >= 48rem)').matches
const SENZA_SCORRERE = { preventScroll: true }

/** Vola una copia sopra tutto, perché la finestra taglia ciò che esce dai suoi bordi. */
function vola(disegno: Element, da: DOMRect, a: DOMRect | undefined) {
  const copia = document.createElement('div')
  if (!a || a.width === 0 || typeof copia.showPopover !== 'function' || !(disegno instanceof SVGElement) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const svg = disegno.cloneNode(true) as SVGElement
  svg.removeAttribute('class')
  copia.className = 'volo'
  copia.popover = 'manual'
  copia.setAttribute('aria-hidden', 'true')
  Object.assign(copia.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` })
  copia.append(svg)
  document.body.append(copia)
  copia.showPopover()
  disegno.style.visibility = 'hidden'
  void muovi(copia, [{ transform: `translate(${da.left - a.left}px, ${da.top - a.top}px) scale(${da.width / a.width})` }, { transform: 'none' }], DURATE.arrivo).then(() => { copia.remove(); disegno.style.visibility = '' })
}

/**
 * Aperta finché è montata. Su telefono sale dal basso, da 768 px sta al centro.
 * Il fuoco va all'elemento con data-fuoco, se c'è. Toccare fuori non chiude: si perderebbe ciò che è scritto.
 */
interface Proprieta {
  titolo: string
  onChiudi: () => void
  /** Il disegno da cui si è aperta: vola fino a quello con data-volo dentro la finestra. */
  da?: () => Element | null
  children: ReactNode
}
export function Finestra({ titolo, onChiudi, da, children }: Proprieta) {
  const finestra = useRef<HTMLDialogElement>(null)
  const inChiusura = useRef(false)
  const ultimoEsc = useRef(0)
  const [pila, imposta] = useState<readonly Sopra[]>([])
  const precedente = useRef(pila)
  const partenza = useRef(da)

  useLayoutEffect(() => {
    const d = finestra.current
    if (!d) return
    const icona = partenza.current?.(), dove = icona?.getBoundingClientRect()
    d.showModal()
    ;(d.querySelector<HTMLElement>('[data-fuoco]') ?? d).focus(SENZA_SCORRERE)
    const arrivo = d.querySelector('[data-volo] svg'), posto = arrivo?.getBoundingClientRect()
    void muovi(d, largo() ? [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateY(100%)', opacity: 1 }, { transform: 'none', opacity: 1 }], DURATE.arrivo)
    if (arrivo && dove) vola(arrivo, dove, posto)
    // Chiuderla prima di toglierla rimette il fuoco dov'era.
    return () => { d.close() }
  }, [])

  useLayoutEffect(() => {
    const d = finestra.current, prima = precedente.current
    precedente.current = pila
    if (!d || prima === pila) return
    const vista = d.querySelector<HTMLElement>(':scope > .vista:not([hidden])')
    if (!vista) return
    const tolta = pila.length < prima.length ? prima[pila.length] : undefined
    if (tolta) {
      // Se intanto sotto è cambiato tutto, fuoco e posizione li ha già messi <Passaggio>.
      if (!tolta.fuoco?.isConnected) return
      d.scrollTop = tolta.altezza
      if (tolta.fuoco instanceof HTMLElement) tolta.fuoco.focus(SENZA_SCORRERE)
    } else {
      d.scrollTop = 0
      ;(vista.querySelector<HTMLElement>('[data-fuoco]') ?? vista).focus(SENZA_SCORRERE)
    }
    void muovi(vista, [{ transform: `translateX(${tolta ? -20 : 28}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], DURATE.normale)
  }, [pila])

  const torna = () => { imposta((p) => p.slice(0, -1)) }
  const comandi: Comandi = {
    vai: (nome, vista) => {
      const d = finestra.current
      imposta((p) => [...p, { id: (p.at(-1)?.id ?? 0) + 1, titolo: nome, vista, fuoco: document.activeElement, altezza: d?.scrollTop ?? 0 }])
    },
    torna,
    chiudi: async (poi = onChiudi) => {
      const d = finestra.current
      if (!d || inChiusura.current) return
      inChiusura.current = true
      await muovi(d, largo() ? [{ transform: 'none', opacity: 1 }, { transform: 'translateY(16px)', opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'translateY(100%)', opacity: 1 }], DURATE.uscita, { easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' })
      poi()
    },
  }
  const indietro = () => { if (pila.length > 0) torna(); else void comandi.chiudi() }

  // Alcuni browser per un solo Esc mandano sia il tasto sia "cancel".
  const esc = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    e.preventDefault()
    ultimoEsc.current = e.timeStamp
    indietro()
  }
  const annullata = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return
    e.preventDefault()
    if (e.timeStamp - ultimoEsc.current > 100) indietro()
  }
  /** Il browser può chiuderla da solo, per esempio con Indietro su Android. */
  const chiusa = () => {
    const d = finestra.current
    if (!d || d.open || inChiusura.current) return
    if (pila.length > 0) { d.showModal(); torna() } else { inChiusura.current = true; onChiudi() }
  }

  return createPortal(
    <dialog ref={finestra} tabIndex={-1} aria-label={pila.at(-1)?.titolo ?? titolo} onKeyDown={esc} onCancel={annullata} onClose={chiusa} className={`finestra${pila.length > 0 ? ' alta' : ''}`}>
      <Contesto value={comandi}>
        <div className="vista" hidden={pila.length > 0}>{children}</div>
        {pila.map((s, i) => <div key={s.id} className="vista" tabIndex={-1} hidden={i < pila.length - 1}>{s.vista}</div>)}
      </Contesto>
    </dialog>,
    document.body,
  )
}
