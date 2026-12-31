import { AuthApiError, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { accessoRecente, gestisci } from '../../supabase/functions/elimina-account/gestisci.ts'
import { amministratore, creaAccount, dispositivo, insieme, metti, type Persona, persona, riga, SUPABASE } from './locale.ts'

const SITO = 'http://127.0.0.1:4181', FUNZIONE = `${SUPABASE}/functions/v1/elimina-account`
let db: SupabaseClient
beforeAll(() => { db = amministratore() })

const chiedi = (gettone: string, testate: Record<string, string> = {}, metodo = 'POST') => new Request(FUNZIONE, { method: metodo, headers: { Origin: SITO, Authorization: `Bearer ${gettone}`, ...testate } })
async function elimina(gettone: string, adesso = Date.now()) {
  const r = await gestisci(chiedi(gettone), { db, origini: [SITO], adesso: () => adesso })
  return { stato: r.status, corpo: (await r.json()) as unknown }
}
const gettone = (amr: unknown) => `x.${Buffer.from(JSON.stringify({ sub: 'x', amr, nome: 'è' })).toString('base64url')}.x`

describe('accesso recente: solo con password e da meno di 5 minuti', () => {
  const ORA = 1_800_000_000
  test.each([
    ['appena fatto', [{ method: 'password', timestamp: ORA }], true],
    ['4 minuti e 59 secondi fa', [{ method: 'password', timestamp: ORA - 299 }], true],
    ['5 minuti fa', [{ method: 'password', timestamp: ORA - 300 }], false],
    ['con il link di un\'email', [{ method: 'otp', timestamp: ORA }], false],
    ['password vecchia, link di adesso', [{ method: 'password', timestamp: ORA - 9999 }, { method: 'otp', timestamp: ORA }], false],
    ['senza dire come', undefined, false],
    ['forma mai vista', ['password'], false],
    ['orario che non è un numero', [{ method: 'password', timestamp: 'adesso' }], false],
  ])('%s: %#', (_, amr, atteso) => { expect(accessoRecente(gettone(amr), ORA * 1000)).toBe(atteso) })
  test.each(['', 'x', 'x.y.z', 'x..x'])('gettone illeggibile (%s)', (g) => { expect(accessoRecente(g, ORA * 1000)).toBe(false) })
})

describe('con il database vero', () => {
  let anna: Persona, a: Awaited<ReturnType<typeof dispositivo>>
  beforeEach(async () => { anna = await creaAccount(persona('Anna')); a = await dispositivo(anna) })
  const cePersona = async () => (await db.auth.admin.getUserById(a.sessione.user.id)).data.user !== null

  test('da sola: spariscono account, frigo e prodotti; poi non si accede più', async () => {
    const latte = riga({ nome: 'Latte', scadenza: '2027-01-05' })
    await metti(a.db, [latte])
    const frigo = (await a.db.from('frigorifero').select('id').single()).data?.id as string
    expect(await elimina(a.sessione.access_token)).toEqual({ stato: 200, corpo: { esito: 'ok' } })
    expect(await cePersona()).toBe(false)
    // Lo controlla l'amministratore: l'account eliminato vedrebbe comunque vuoto.
    expect(await db.from('frigorifero').select('id').eq('id', frigo)).toMatchObject({ error: null, data: [] })
    expect(await db.from('articolo').select('id').eq('id', latte.id)).toMatchObject({ error: null, data: [] })
    await expect(dispositivo(anna)).rejects.toMatchObject({ code: 'invalid_credentials' })
    expect((await elimina(a.sessione.access_token)).stato).toBe(401)
  })
  test('in un frigo condiviso: i prodotti restano e il ruolo passa', async () => {
    const b = await dispositivo(await creaAccount(persona('Bruno')))
    await insieme(a.db, b.db)
    await metti(a.db, [riga({ nome: 'Latte', scadenza: '2027-01-05' })])
    await a.db.rpc('crea_invito')
    expect((await elimina(a.sessione.access_token)).corpo).toEqual({ esito: 'ok' })
    expect((await b.db.from('articolo').select('nome')).data).toEqual([{ nome: 'Latte' }])
    expect((await b.db.from('membro').select('utente, ruolo')).data).toEqual([{ utente: b.sessione.user.id, ruolo: 'proprietario' }])
  })
  test('due richieste insieme: tutte e due riuscite', async () => {
    // Si elimina solo quando tutte e due hanno superato il controllo dell'accesso: altrimenti una delle due può trovarsi già fuori (401).
    let arrivate = 0, via = () => {}
    const insiemeQui = new Promise<void>((r) => { via = r })
    const vera = db.auth.admin.deleteUser.bind(db.auth.admin)
    const spia = vi.spyOn(db.auth.admin, 'deleteUser').mockImplementation(async (id) => { if (++arrivate === 2) via(); await insiemeQui; return vera(id) })
    const due = await Promise.all([elimina(a.sessione.access_token), elimina(a.sessione.access_token)])
    spia.mockRestore()
    expect(due).toEqual(Array(2).fill({ stato: 200, corpo: { esito: 'ok' } }))
    expect(await cePersona()).toBe(false)
  })
  test.each([[1, 200, false], [2, 500, true]])('eliminazione fallita %i volte: si ritenta una volta sola', async (guasti, stato, resta) => {
    let volte = 0
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const vera = db.auth.admin.deleteUser.bind(db.auth.admin)
    const spia = vi.spyOn(db.auth.admin, 'deleteUser').mockImplementation(async (id) => ++volte > guasti ? vera(id) : { data: { user: null }, error: new AuthApiError('deadlock detected', 500, 'unexpected_failure') })
    expect((await elimina(a.sessione.access_token)).stato).toBe(stato)
    expect(spia).toHaveBeenCalledTimes(2)
    spia.mockRestore()
    expect(await cePersona()).toBe(resta)
  })
  test("l'accesso di 5 minuti fa non basta, nemmeno se il gettone è appena stato rinnovato", async () => {
    const dopo = Date.now() + 301_000
    expect((await elimina(a.sessione.access_token, dopo)).corpo).toEqual({ esito: 'accesso_vecchio' })
    await vi.waitFor(() => { expect(Date.now() - Date.parse(a.sessione.user.last_sign_in_at ?? '')).toBeGreaterThan(2000) }, 5000)
    const rinnovato = (await a.db.auth.refreshSession()).data.session?.access_token ?? ''
    expect(rinnovato).not.toBe(a.sessione.access_token)
    expect((await elimina(rinnovato, Date.parse(a.sessione.user.last_sign_in_at ?? '') + 301_000)).corpo).toEqual({ esito: 'accesso_vecchio' })
    expect(await cePersona()).toBe(true)
  })
  test('altro sito, metodo sbagliato, gettone inventato: niente', async () => {
    const stato = async (r: Request) => (await gestisci(r, { db, origini: [SITO] })).status
    expect(await stato(chiedi(a.sessione.access_token, { Origin: 'https://altro.example' }))).toBe(403)
    expect(await stato(chiedi(a.sessione.access_token, {}, 'GET'))).toBe(405)
    expect(await stato(chiedi(gettone([{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }])))).toBe(401)
    expect(await cePersona()).toBe(true)
  })
  test('la funzione accesa in locale risponde allo stesso modo', async () => {
    const r = await fetch(chiedi(a.sessione.access_token))
    expect([r.status, await r.json()]).toEqual([200, { esito: 'ok' }])
    expect(await cePersona()).toBe(false)
  }, 30_000)
})
