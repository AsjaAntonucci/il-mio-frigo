import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Campo, CampoPassword } from '@/componenti/Campo.tsx'
import { messaggioErrore, svelaIscritto } from '@/dati/errori.ts'
import { supabase } from '@/dati/supabase.ts'
import { PASSWORD_MINIMA, schemaIscrizione } from '@/dominio/account.ts'
import { ModuloAccesso } from './ModuloAccesso.tsx'
import { Posta } from './Posta.tsx'
import { useControllo } from './useControllo.ts'

/** In un'altra scheda: ciò che si è già scritto non si perde. */
const Leggi = () => <a href="#/privacy" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-3">Come usiamo i tuoi dati</a>

export function Iscriviti() {
  const controllo = useControllo()
  const [mandata, segnaMandata] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schemaIscrizione), defaultValues: { nome: '', email: '', password: '' } })

  const invia = handleSubmit(async ({ nome, email, password }) => {
    const captchaToken = await controllo.chiedi()
    if (captchaToken === null) return
    const { error } = await supabase.auth.signUp({ email, password, options: { captchaToken, data: { nome } } })
    if (error?.code === 'weak_password') setError('password', { message: messaggioErrore(error) }, { shouldFocus: true })
    else if (error && !svelaIscritto(error)) setError('root', { message: messaggioErrore(error) })
    else segnaMandata(email)
  })
  // Stesso testo se l'email è nuova o già iscritta: così nessuno scopre chi ha un account.
  if (mandata !== null) return <Posta email={mandata} tipo="signup" testo={`Se ${mandata} non ha ancora un account, tra poco riceve un'email: aprila e tocca "Conferma email". Se ce l'ha già, accedi o recupera la password.`} />
  return (
    <ModuloAccesso titolo="Crea il tuo frigo" scelta="/iscriviti" stato="Riceverai un'email per confermare l'account." azione="Crea account" inCorso={isSubmitting} errore={errors.root?.message} controllo={controllo} onInvia={(e) => { void invia(e) }} sotto={<Leggi />}>
      <Campo etichetta="Nome" autoComplete="given-name" aiuto="Lo vede chi condivide il frigo con te." errore={errors.nome?.message} {...register('nome')} />
      <Campo etichetta="Email" type="email" autoComplete="username" errore={errors.email?.message} {...register('email')} />
      <CampoPassword etichetta="Password" autoComplete="new-password" aiuto={`Almeno ${PASSWORD_MINIMA} caratteri.`} errore={errors.password?.message} {...register('password')} />
    </ModuloAccesso>
  )
}
