import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { beforeEach, expect, test } from 'vitest'
import { cancellaCopiaLocale, CHIAVE_SESSIONE } from './copia.ts'
import { ErroreDati, erroreDati, messaggioErrore, svelaIscritto } from './errori.ts'

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

test("all'uscita sparisce tutto ciò che è della 4.0, tranne i dati della 3.1, se si è già chiesto di copiarli e la sessione, che gestisce Supabase", () => {
  localStorage.setItem('frigo-v1', '3.1')
  localStorage.setItem(CHIAVE_SESSIONE, 's')
  localStorage.setItem(`${CHIAVE_SESSIONE}-user`, 's')
  localStorage.setItem('frigo4.chiesto31', '1')
  localStorage.setItem('frigo4.articoli', 'x')
  localStorage.setItem('frigo4.spesa', 'x')
  sessionStorage.setItem('frigo4.bozza', 'x')
  sessionStorage.setItem('altro', 'x')
  cancellaCopiaLocale()
  expect(Object.keys(localStorage).sort()).toEqual(['frigo-v1', 'frigo4.chiesto31', CHIAVE_SESSIONE, `${CHIAVE_SESSIONE}-user`].sort())
  expect(Object.keys(sessionStorage)).toEqual(['altro'])
})
test("l'invito in sospeso resta se cambia account o l'accesso scade; con \"Esci\" sparisce", () => {
  localStorage.setItem('frigo4.invito', 'x')
  cancellaCopiaLocale('anna')
  expect(localStorage.getItem('frigo4.invito')).toBe('x')
  cancellaCopiaLocale()
  expect(localStorage.getItem('frigo4.invito')).toBeNull()
})
test.each([
  ['invalid_credentials', 'Email o password non corrette.'],
  ['over_request_rate_limit', 'Troppi tentativi. Aspetta qualche minuto e riprova.'],
  ['captcha_failed', 'Il controllo anti-bot non è riuscito. Riprova.'],
  ['weak_password', 'Questa password è troppo facile da indovinare. Scegline un\'altra.'],
  ['same_password', 'Scegli una password diversa da quella di prima.'],
  ['otp_expired', 'Il collegamento è scaduto o è già stato usato.'],
  ['un_codice_mai_visto', 'Qualcosa non ha funzionato. Riprova tra poco.'],
])('%s in parole semplici', (codice, frase) => {
  expect(messaggioErrore(new AuthApiError('Original English text', 400, codice))).toBe(frase)
})
test('senza rete lo dice; il testo inglese del server non arriva mai sullo schermo', () => {
  expect(messaggioErrore(new AuthRetryableFetchError('Failed to fetch', 0))).toBe('Non riesco a collegarmi. Controlla la rete e riprova.')
  expect(messaggioErrore(new TypeError('Failed to fetch'))).toBe('Qualcosa non ha funzionato. Riprova tra poco.')
})
test.each([['over_email_send_rate_limit', true], ['user_already_exists', true], ['email_exists', true], ['over_request_rate_limit', false]])(
  '%s direbbe a chiunque che quell\'indirizzo è iscritto: %s', (codice, atteso) => {
    expect(svelaIscritto(new AuthApiError('x', 429, codice))).toBe(atteso)
  },
)
test('errori del database: rete, frigo pieno, tutto il resto', () => {
  const e = (codice: string, stato: number, message = 'Original English text') => erroreDati({ code: codice, message }, stato)
  expect(e('', 0)).toMatchObject({ tipo: 'rete', message: 'Non riesco a collegarmi. Controlla la rete e riprova.' })
  expect(e('PT409', 409, 'frigo_cambiato')).toMatchObject({ tipo: 'server' })
  expect(e('PT409', 409, 'frigo_pieno')).toMatchObject({ tipo: 'pieno', message: 'Il frigo è pieno: al massimo 1000 prodotti.' })
  expect(e('42501', 403)).toMatchObject({ tipo: 'server', message: 'Qualcosa non ha funzionato. Riprova tra poco.' })
  expect(messaggioErrore(new ErroreDati('pieno'))).toBe('Il frigo è pieno: al massimo 1000 prodotti.')
})
