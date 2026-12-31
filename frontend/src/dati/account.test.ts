import { AuthApiError, FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cambiaPassword, eliminaAccount, verificaPassword } from './account.ts'
import { ErroreDati } from './errori.ts'

const rete = vi.hoisted(() => ({
  signInWithPassword: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(), getUser: vi.fn(), invoke: vi.fn(),
}))
vi.mock('./supabase.ts', () => ({ supabase: { auth: rete, functions: { invoke: rete.invoke } } }))

const rifiuto = (code: string) => new AuthApiError('server text', 400, code)

beforeEach(() => {
  vi.resetAllMocks()
  for (const f of [rete.signInWithPassword, rete.updateUser, rete.signOut, rete.getUser]) f.mockResolvedValue({ error: null })
})

describe('password', () => {
  test('la verifica rifà l\'accesso con il gettone anti-bot', async () => {
    await verificaPassword('anna@esempio.it', 'segreta', 'gettone')
    expect(rete.signInWithPassword).toHaveBeenCalledWith({ email: 'anna@esempio.it', password: 'segreta', options: { captchaToken: 'gettone' } })
  })
  test('la verifica lancia l\'errore del server com\'è', async () => {
    const errore = rifiuto('invalid_credentials')
    rete.signInWithPassword.mockResolvedValue({ error: errore })
    await expect(verificaPassword('a@b.it', 'x', 'g')).rejects.toBe(errore)
  })
  test('dopo il cambio si chiudono gli altri dispositivi', async () => {
    await cambiaPassword('nuova-password')
    expect(rete.updateUser).toHaveBeenCalledWith({ password: 'nuova-password' })
    expect(rete.signOut).toHaveBeenCalledWith({ scope: 'others' })
  })
  test('password rifiutata: errore, e nessun dispositivo esce', async () => {
    const errore = rifiuto('same_password')
    rete.updateUser.mockResolvedValue({ error: errore })
    await expect(cambiaPassword('x')).rejects.toBe(errore)
    expect(rete.signOut).not.toHaveBeenCalled()
  })
  test('se la chiusura degli altri non riesce, il cambio vale lo stesso', async () => {
    rete.signOut.mockRejectedValue(new Error('rete'))
    await expect(cambiaPassword('nuova-password')).resolves.toBeUndefined()
  })
})

describe('eliminare l\'account', () => {
  const risponde = (data: unknown, error: unknown = null) => { rete.invoke.mockResolvedValue({ data, error }) }
  const uscito = () => { expect(rete.signOut).toHaveBeenCalledWith({ scope: 'local' }) }

  test('ok: chiama la funzione ed esce da questo dispositivo', async () => {
    risponde({ esito: 'ok' })
    await expect(eliminaAccount()).resolves.toBe('ok')
    expect(rete.invoke).toHaveBeenCalledWith('elimina-account', { method: 'POST', signal: expect.any(AbortSignal) as AbortSignal })
    uscito()
  })
  test('accesso vecchio: si resta dentro', async () => {
    risponde({ esito: 'accesso_vecchio' })
    await expect(eliminaAccount()).resolves.toBe('accesso_vecchio')
    expect(rete.signOut).not.toHaveBeenCalled()
  })
  test('risposta persa ma l\'account non c\'è più: ok', async () => {
    risponde(null, new FunctionsFetchError(null))
    rete.getUser.mockResolvedValue({ error: rifiuto('user_not_found') })
    await expect(eliminaAccount()).resolves.toBe('ok')
    uscito()
  })
  test.each<[string, Error | null, string]>([
    ['nessuna risposta', new FunctionsFetchError(null), 'rete'],
    ['errore del server', new FunctionsHttpError(null), 'server'],
    ['risposta incomprensibile', null, 'server'],
  ])('%s e l\'account c\'è ancora: errore', async (_caso, errore, tipo) => {
    risponde(errore ? null : { boh: 1 }, errore)
    const e = await eliminaAccount().then(() => null, (x: unknown) => x)
    expect(e).toBeInstanceOf(ErroreDati)
    expect((e as ErroreDati).tipo).toBe(tipo)
    expect(rete.signOut).not.toHaveBeenCalled()
  })
})
