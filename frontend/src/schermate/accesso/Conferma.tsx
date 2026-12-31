import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { dopoAccesso } from '@/dati/invito.ts'
import { supabase } from '@/dati/supabase.ts'
import { Foglio, ModuloAccesso } from './ModuloAccesso.tsx'

/**
 * Si arriva dal collegamento nell'email, anche da un altro dispositivo.
 * Il codice si usa solo al tocco: i filtri antispam che aprono i collegamenti non lo consumano.
 */
export function Conferma() {
  const [parametri] = useSearchParams()
  const vai = useNavigate()
  // Letto all'apertura: verificato il codice entra anche la scheda rimasta aperta, che apre l'invito e ne cancella il ricordo.
  const [dove] = useState(() => dopoAccesso())
  const [inCorso, segnaInCorso] = useState(false)
  const [errore, segnaErrore] = useState<string>()
  const [scaduto, segnaScaduto] = useState(false)
  const token_hash = parametri.get('token_hash')

  const conferma = async (codice: string) => {
    segnaInCorso(true)
    segnaErrore(undefined)
    const { error } = await supabase.auth.verifyOtp({ token_hash: codice, type: 'email' })
    segnaInCorso(false)
    if (!error) void vai(dove, { replace: true })
    else if (error.code === 'otp_expired') segnaScaduto(true)
    else segnaErrore(messaggioErrore(error))
  }
  if (scaduto || !token_hash) {
    return (
      <Foglio titolo="Conferma l'email">
        <p role="alert"><strong>Il collegamento non vale più.</strong> È scaduto o è già stato usato. Accedi con la tua email: se manca ancora la conferma, potrai chiedere un altro messaggio.</p>
        <Bottone tipo="conferma" asChild><Link to="/accedi">Vai ad Accedi</Link></Bottone>
      </Foglio>
    )
  }
  return (
    <ModuloAccesso titolo="Conferma l'email" azione="Conferma email" inCorso={inCorso} errore={errore} onInvia={(e) => { e.preventDefault(); void conferma(token_hash) }}>
      <p>Tocca "Conferma email" per attivare l'account e aprire il tuo frigo.</p>
    </ModuloAccesso>
  )
}
