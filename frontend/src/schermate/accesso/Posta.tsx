import { useEffect, useRef, useState } from 'react'
import { messaggioErrore, svelaIscritto } from '@/dati/errori.ts'
import { supabase } from '@/dati/supabase.ts'
import { Collegamento, ModuloAccesso } from './ModuloAccesso.tsx'
import { useControllo } from './useControllo.ts'

/** Dopo una richiesta: che cosa cercare nella posta e che cosa fare se non arriva. */
export function Posta({ email, tipo, testo }: { email: string; tipo: 'signup' | 'recovery'; testo: string }) {
  const controllo = useControllo()
  const [inCorso, segnaInCorso] = useState(false)
  const [errore, segnaErrore] = useState<string>()
  const [rimandata, segnaRimandata] = useState(false)
  const inizio = useRef<HTMLParagraphElement>(null)
  useEffect(() => { inizio.current?.focus() }, [])

  const rimanda = async () => {
    segnaInCorso(true)
    segnaErrore(undefined)
    segnaRimandata(false)
    const captchaToken = await controllo.chiedi()
    if (captchaToken !== null) {
      const { error } = tipo === 'signup'
        ? await supabase.auth.resend({ type: 'signup', email, options: { captchaToken } })
        : await supabase.auth.resetPasswordForEmail(email, { captchaToken })
      if (error && !svelaIscritto(error)) segnaErrore(messaggioErrore(error))
      else segnaRimandata(true)
    }
    segnaInCorso(false)
  }
  return (
    <ModuloAccesso titolo="Controlla la posta" azione="Invia di nuovo" inCorso={inCorso} errore={errore} controllo={controllo} sotto={<Collegamento a="/accedi">Torna ad Accedi</Collegamento>} onInvia={(e) => { e.preventDefault(); void rimanda() }}>
      {/* Riceve il fuoco: chi ascolta lo schermo sente subito che cosa è cambiato. */}
      <p tabIndex={-1} ref={inizio} className="wrap-anywhere outline-none">{testo}</p>
      <p>Non la trovi? Guarda tra la posta indesiderata. Il collegamento vale un'ora.</p>
      <p role="status" className="font-semibold empty:hidden">{rimandata && 'Richiesta inviata di nuovo. Può volerci qualche minuto.'}</p>
    </ModuloAccesso>
  )
}
