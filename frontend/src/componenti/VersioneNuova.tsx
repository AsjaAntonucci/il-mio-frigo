import { useVersioneNuova } from '@/lib/versione.ts'
import { Bottone } from './Bottone.tsx'

/**
 * Riga in cima alla schermata quando c'è una versione nuova: si cambia solo se lo si chiede.
 * Il riquadro c'è sempre, vuoto, come in Messaggio. aria-live e aria-atomic sono ciò che fa role="status", senza un secondo "status" accanto a quello delle schermate.
 */
export function VersioneNuova() {
  const { pronta, aggiorna } = useVersioneNuova()
  return (
    <div aria-live="polite" aria-atomic="true" className="versione">
      {pronta && <div><span>È disponibile una versione nuova</span><Bottone tipo="modifica" onClick={aggiorna}>Aggiorna</Bottone></div>}
    </div>
  )
}
