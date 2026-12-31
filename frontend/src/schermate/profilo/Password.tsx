import { zodResolver } from '@hookform/resolvers/zod'
import { isAuthError } from '@supabase/supabase-js'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import type { z } from 'zod'
import { Bottone } from '@/componenti/Bottone.tsx'
import { CampoPassword } from '@/componenti/Campo.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { cambiaPassword, verificaPassword } from '@/dati/account.ts'
import { messaggioErrore } from '@/dati/errori.ts'
import { useSessione } from '@/dati/sessione.tsx'
import { PASSWORD_ERRATA, PASSWORD_MINIMA, schemaCambio } from '@/dominio/account.ts'
import { useControllo } from '../accesso/useControllo.ts'
import { ModuloProtetto } from './ModuloProtetto.tsx'

export function Password() {
  const { utente } = useSessione()
  const controllo = useControllo(), vai = useNavigate(), avvisa = useMessaggio()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schemaCambio), defaultValues: { attuale: '', password: '' } })
  // Chi se n'è andato con "Annulla" non vuole più il cambio, né essere riportato indietro.
  const qui = useRef(true)
  useEffect(() => { qui.current = true; return () => { qui.current = false } }, [])
  const ancoraQui = () => qui.current

  const invia = async ({ attuale, password }: z.output<typeof schemaCambio>) => {
    const captchaToken = await controllo.chiedi()
    if (captchaToken === null) return
    try {
      await verificaPassword(utente?.email ?? '', attuale, captchaToken)
      if (!ancoraQui()) return
      await cambiaPassword(password)
    } catch (e) {
      const codice = isAuthError(e) ? e.code : undefined
      if (codice === 'invalid_credentials') setError('attuale', { message: PASSWORD_ERRATA }, { shouldFocus: true })
      else {
        const delCampo = codice === 'weak_password' || codice === 'same_password'
        setError(delCampo ? 'password' : 'root', { message: messaggioErrore(e) }, { shouldFocus: delCampo })
      }
      return
    }
    avvisa('Password cambiata')
    if (ancoraQui()) void vai('/profilo', { replace: true })
  }
  return (
    <ModuloProtetto
      titolo="Cambia password" inCorso={isSubmitting} errore={errors.root?.message} controllo={controllo} onInvia={(e) => { void handleSubmit(invia)(e) }}
      pulsante={<Bottone tipo="conferma" type="submit" rete>{isSubmitting ? 'Un momento…' : 'Salva password'}</Bottone>}
    >
      <CampoPassword etichetta="Password attuale" autoComplete="current-password" errore={errors.attuale?.message} {...register('attuale')} />
      <CampoPassword etichetta="Nuova password" autoComplete="new-password" aiuto={`Almeno ${PASSWORD_MINIMA} caratteri.`} errore={errors.password?.message} {...register('password')} />
      <p>Gli altri dispositivi dovranno accedere di nuovo.</p>
    </ModuloProtetto>
  )
}
