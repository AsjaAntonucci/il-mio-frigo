import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Campo, CampoPassword } from '@/componenti/Campo.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { supabase } from '@/dati/supabase.ts'
import { schemaAccesso } from '@/dominio/account.ts'
import { Collegamento, ModuloAccesso } from './ModuloAccesso.tsx'
import { Posta } from './Posta.tsx'
import { useControllo } from './useControllo.ts'

/** Riuscito l'accesso non serve spostarsi: ci pensano i percorsi in App.tsx. */
export function Accedi() {
  const controllo = useControllo()
  const [daConfermare, chiediConferma] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schemaAccesso), defaultValues: { email: '', password: '' } })

  const invia = handleSubmit(async ({ email, password }) => {
    const captchaToken = await controllo.chiedi()
    if (captchaToken === null) return
    const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
    // Il server lo dice solo a chi ha scritto la password giusta.
    if (error?.code === 'email_not_confirmed') chiediConferma(email)
    else if (error) setError('root', { message: messaggioErrore(error) })
  })
  if (daConfermare !== null) return <Posta email={daConfermare} tipo="signup" testo={`Prima di accedere conferma l'email: apri il messaggio mandato a ${daConfermare} e tocca "Conferma email".`} />
  return (
    <ModuloAccesso titolo="Apri il tuo frigo" scelta="/accedi" azione="Accedi" inCorso={isSubmitting} errore={errors.root?.message} controllo={controllo} sotto={<Collegamento a="/recupera">Password dimenticata</Collegamento>} onInvia={(e) => { void invia(e) }}>
      <Campo etichetta="Email" type="email" autoComplete="username" errore={errors.email?.message} {...register('email')} />
      <CampoPassword etichetta="Password" autoComplete="current-password" errore={errors.password?.message} {...register('password')} />
    </ModuloAccesso>
  )
}
