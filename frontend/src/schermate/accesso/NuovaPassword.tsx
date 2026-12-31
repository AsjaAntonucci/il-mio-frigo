import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Bottone } from '@/componenti/Bottone.tsx'
import { CampoPassword } from '@/componenti/Campo.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { dopoAccesso } from '@/dati/invito.ts'
import { supabase } from '@/dati/supabase.ts'
import { PASSWORD_MINIMA, schemaNuovaPassword } from '@/dominio/account.ts'
import { Foglio, ModuloAccesso } from './ModuloAccesso.tsx'

export function NuovaPassword() {
  const [parametri] = useSearchParams()
  const vai = useNavigate()
  // Letto all'apertura: verificato il codice entra anche la scheda rimasta aperta, che apre l'invito e ne cancella il ricordo.
  const [dove] = useState(() => dopoAccesso())
  const [scaduto, segnaScaduto] = useState(false)
  // Il codice vale una volta: se poi la password viene rifiutata, si riprova senza richiederne un altro.
  const [verificato, segnaVerificato] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schemaNuovaPassword), defaultValues: { password: '' } })
  const token_hash = parametri.get('token_hash')

  const invia = handleSubmit(async ({ password }) => {
    if (!verificato) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: token_hash ?? '', type: 'recovery' })
      if (error?.code === 'otp_expired') { segnaScaduto(true); return }
      if (error) { setError('root', { message: messaggioErrore(error) }); return }
      segnaVerificato(true)
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      const delCampo = error.code === 'weak_password' || error.code === 'same_password'
      setError(delCampo ? 'password' : 'root', { message: messaggioErrore(error) }, { shouldFocus: delCampo })
      return
    }
    // Chi conosceva la vecchia password non deve restare dentro.
    await supabase.auth.signOut({ scope: 'others' })
    void vai(dove, { replace: true })
  })
  if (scaduto || !token_hash) {
    return (
      <Foglio titolo="Nuova password">
        <p role="alert"><strong>Il collegamento non vale più.</strong> È scaduto o è già stato usato. Chiedi un'altra email.</p>
        <Bottone tipo="conferma" asChild><Link to="/recupera">Chiedi un'altra email</Link></Bottone>
      </Foglio>
    )
  }
  return (
    <ModuloAccesso titolo="Nuova password" stato="Gli altri dispositivi dovranno accedere di nuovo." azione="Salva password" inCorso={isSubmitting} errore={errors.root?.message} onInvia={(e) => { void invia(e) }}>
      <CampoPassword etichetta="Nuova password" autoComplete="new-password" aiuto={`Almeno ${PASSWORD_MINIMA} caratteri.`} errore={errors.password?.message} {...register('password')} />
    </ModuloAccesso>
  )
}
