import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { filtroLetture, normalizzaCodice } from '@/dominio/codice.ts'

/** negata: manca il permesso. assente: non c'è. occupata: c'è ma non parte. lettore: non si è scaricato ciò che riconosce i codici. */
export type GuastoLettore = 'negata' | 'assente' | 'occupata' | 'lettore'
export type Torcia = (accesa: boolean) => Promise<void>

interface Proprieta {
  /** Falso con una finestra aperta sopra: la fotocamera resta accesa ma non si legge niente. */
  attivo: boolean
  onCodice: (codice: string) => void
  onErrore: (e: GuastoLettore) => void
  /** L'immagine si vede. La torcia c'è solo se il telefono la offre. */
  onPronta: (torcia: Torcia | null) => void
}

const OGNI = 120
const LATO_MASSIMO = 1280

function guastoDi(e: unknown): GuastoLettore {
  const nome = e instanceof Error || e instanceof DOMException ? e.name : ''
  if (nome === 'NotAllowedError' || nome === 'SecurityError') return 'negata'
  // TypeError: il browser non dà la fotocamera a questa pagina, per esempio senza https.
  return nome === 'NotFoundError' || nome === 'OverconstrainedError' || nome === 'TypeError' ? 'assente' : 'occupata'
}
function torciaDi(traccia: MediaStreamTrack): Torcia | null {
  if (!('getCapabilities' in traccia) || !('torch' in traccia.getCapabilities())) return null
  return (torch) => traccia.applyConstraints({ advanced: [{ torch } as MediaTrackConstraintSet] })
}
const ascolta = (f: () => void) => { document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f) } }

/** La fotocamera: accesa finché questo componente è sullo schermo e l'app è in vista. */
export function Lettore({ attivo, onCodice, onErrore, onPronta }: Proprieta) {
  const schermo = useRef<HTMLVideoElement>(null)
  const [filtro] = useState(filtroLetture)
  const inVista = useSyncExternalStore(ascolta, () => document.visibilityState === 'visible')
  const staLeggendo = useEffectEvent(() => attivo)
  const pronta = useEffectEvent(onPronta), guasta = useEffectEvent(onErrore)
  const visto = useEffectEvent((testo: string | null) => {
    if (!attivo) return
    const codice = filtro.letto(testo === null ? null : normalizzaCodice(testo), performance.now())
    if (codice === null) return
    filtro.gestito(codice)
    onCodice(codice)
  })

  useEffect(() => {
    const video = schermo.current
    if (!inVista || !video) return
    const uscita = new AbortController(), vivo = () => !uscita.signal.aborted
    let orologio = 0, flusso: MediaStream | undefined
    const spegni = () => { flusso?.getTracks().forEach((t) => { t.stop() }) }
    const fallisci = (e: GuastoLettore) => { if (vivo()) { spegni(); guasta(e) } }

    const accendi = async () => {
      const lettura = import('@/lib/lettura.ts').then(async (l) => { await l.prepara(); return l.leggi })
      lettura.catch(() => undefined) // Se manca la fotocamera non importa più: conta solo quando la si aspetta, sotto.
      try {
        flusso = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
      } catch (e) { fallisci(guastoDi(e)); return }
      // Il permesso può arrivare quando si è già altrove.
      if (!vivo()) { spegni(); return }
      const traccia = flusso.getVideoTracks()[0]
      if (!traccia) { fallisci('assente'); return }
      traccia.addEventListener('ended', () => { fallisci('occupata') })
      video.srcObject = flusso
      await video.play().catch(() => undefined) // Interrotto se intanto si esce.
      if (vivo()) pronta(torciaDi(traccia))

      let leggi
      try { leggi = await lettura } catch { fallisci('lettore'); return }
      const tela = document.createElement('canvas'), penna = tela.getContext('2d', { willReadFrequently: true })
      const giro = async () => {
        if (!vivo()) return
        if (penna && staLeggendo() && video.videoWidth > 0) {
          const scala = Math.min(1, LATO_MASSIMO / Math.max(video.videoWidth, video.videoHeight))
          tela.width = Math.round(video.videoWidth * scala)
          tela.height = Math.round(video.videoHeight * scala)
          penna.drawImage(video, 0, 0, tela.width, tela.height)
          const testo = await leggi(penna.getImageData(0, 0, tela.width, tela.height)).catch(() => null)
          if (vivo()) visto(testo)
        }
        orologio = window.setTimeout(() => { void giro() }, OGNI)
      }
      void giro()
    }
    void accendi()
    return () => { uscita.abort(); window.clearTimeout(orologio); spegni(); video.srcObject = null }
  }, [inVista])

  return (
    <div className="inquadra">
      <video ref={schermo} muted playsInline aria-hidden="true" />
      <span className="cornice" aria-hidden="true"><i /><i /><i /><i /></span>
    </div>
  )
}
