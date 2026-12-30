import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Campo } from '@/componenti/Campo.tsx'
import { messaggioErrore, svelaIscritto } from '@/dati/errori.ts'
import { supabase } from '@/dati/supabase.ts'
import { schemaRecupero } from '@/dominio/account.ts'
import { Collegamento, ModuloAccesso } from './ModuloAccesso.tsx'
import { Posta } from './Posta.tsx'
import { useControllo } from './useControllo.ts'

export function Recupera() {
  const controllo = useControllo()
  const [mandata, segnaMandata] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schemaRecupero), defaultValues: { email: '' } })

  const invia = handleSubmit(async ({ email }) => {
    const captchaToken = await controllo.chiedi()
    if (captchaToken === null) return
    const { error } = await supabase.auth.resetPasswordForEmail(email, { captchaToken })
    if (error && !svelaIscritto(error)) setError('root', { message: messaggioErrore(error) })
    else segnaMandata(email)
  })
  if (mandata !== null) return <Posta email={mandata} tipo="recovery" testo={`Se ${mandata} ha un account, tra poco riceve un'email: aprila e tocca "Scegli la password".`} />
  return (
    <ModuloAccesso titolo="Password dimenticata" stato="Ti mandiamo un'email per sceglierne una nuova." azione="Invia email" sotto={<Collegamento a="/accedi">Torna ad Accedi</Collegamento>} inCorso={isSubmitting} errore={errors.root?.message} controllo={controllo} onInvia={(e) => { void invia(e) }}>
      <Campo etichetta="Email" type="email" autoComplete="username" errore={errors.email?.message} {...register('email')} />
    </ModuloAccesso>
  )
}
