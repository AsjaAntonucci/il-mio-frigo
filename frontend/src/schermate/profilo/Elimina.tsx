import { zodResolver } from '@hookform/resolvers/zod'
import { isAuthError } from '@supabase/supabase-js'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { Bottone } from '@/componenti/Bottone.tsx'
import { CampoPassword } from '@/componenti/Campo.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { eliminaAccount, verificaPassword } from '@/dati/account.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { type Frigorifero, useFrigorifero } from '@/dati/frigorifero.ts'
import { useSessione } from '@/dati/sessione.tsx'
import { PASSWORD_ERRATA, schemaAccesso } from '@/dominio/account.ts'
import { useControllo } from '../accesso/useControllo.ts'
import { ModuloProtetto } from './ModuloProtetto.tsx'

const schema = schemaAccesso.pick({ password: true })
const elenco = new Intl.ListFormat('it')

function cheCosaSparisce(frigo: Frigorifero | undefined): string {
  if (!frigo) return "Sparisce per sempre il tuo account. Se nel frigo ci sei solo tu sparisce anche quello, con tutto ciò che contiene; altrimenti resta agli altri."
  const altri = frigo.persone.filter((p) => !p.io).map((p) => p.nome)
  if (altri.length === 0) return 'Spariscono per sempre il tuo account e il tuo frigo con tutto ciò che contiene.'
  return `Sparisce per sempre il tuo account. Il frigo resta a ${elenco.format(altri)} con tutti i prodotti.`
}

export function Elimina() {
  const { utente } = useSessione()
  const { frigo } = useFrigorifero()
  const controllo = useControllo(), avvisa = useMessaggio()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '' } })
  // Chi se n'è andato con "Annulla" mentre si controllava la password tiene il suo account.
  const qui = useRef(true)
  useEffect(() => { qui.current = true; return () => { qui.current = false } }, [])
  const ancoraQui = () => qui.current

  const invia = async ({ password }: z.output<typeof schema>) => {
    const captchaToken = await controllo.chiedi()
    if (captchaToken === null) return
    try {
      await verificaPassword(utente?.email ?? '', password, captchaToken)
      if (!ancoraQui()) return
      if (await eliminaAccount() === 'accesso_vecchio') { setError('root', { message: "Non sono riuscito a verificare l'accesso. Riprova." }); return }
    } catch (e) {
      if (isAuthError(e) && e.code === 'invalid_credentials') setError('password', { message: PASSWORD_ERRATA }, { shouldFocus: true })
      else setError('root', { message: messaggioErrore(e) })
      return
    }
    // Ad Accedi ci porta App.tsx: da questo dispositivo si è già usciti.
    avvisa('Account eliminato')
  }
  return (
    <ModuloProtetto
      titolo="Elimina account" inCorso={isSubmitting} errore={errors.root?.message} controllo={controllo} onInvia={(e) => { void handleSubmit(invia)(e) }}
      pulsante={<Bottone tipo="elimina" type="submit" rete>{isSubmitting ? 'Un momento…' : 'Elimina account'}</Bottone>}
    >
      <p className="wrap-anywhere">{cheCosaSparisce(frigo)}</p>
      <p>Se vuoi una copia dei tuoi dati, prima scaricala dal profilo.</p>
      <CampoPassword etichetta="Password" autoComplete="current-password" aiuto="Serve per essere sicuri che sei tu." errore={errors.password?.message} {...register('password')} />
    </ModuloProtetto>
  )
}
