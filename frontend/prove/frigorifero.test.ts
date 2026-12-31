import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { creaInvito, entraNelFrigo, esciDalFrigo, guardaInvito, leggiFrigorifero, leggiMieiDati, rimuoviPersona, rinominaFrigorifero, rinominaPersona } from '@/dati/frigorifero.ts'
import { richieste } from '@/dati/richieste.ts'
import { supabase } from '@/dati/supabase.ts'
import { amministratore, ANTI_BOT, creaAccount, dispositivo, insieme, metti, persona, riga } from './locale.ts'

/** Anna usa l'app; Bruno sta su un altro dispositivo. */
let bruno: SupabaseClient, idBruno: string, anna: string
const veraRete = globalThis.fetch
beforeEach(async () => {
  const a = await creaAccount(persona('Anna')), b = await dispositivo(await creaAccount(persona('Bruno')))
  bruno = b.db
  idBruno = b.sessione.user.id
  const { data, error } = await supabase.auth.signInWithPassword({ email: a.email, password: a.password, options: { captchaToken: ANTI_BOT } })
  expect(error).toBeNull()
  anna = data.user?.id ?? ''
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
/** La richiesta arriva al server, la risposta no: per le prime "quante" volte. */
function perdi(funzione: string, quante = 1) {
  const conto = { perse: 0 }
  vi.stubGlobal('fetch', async (dove: RequestInfo | URL, dati?: RequestInit) => {
    const r = await veraRete(dove, dati)
    if (conto.perse < quante && (dove instanceof Request ? dove.url : dove.toString()).includes(funzione)) { conto.perse++; throw new TypeError('Failed to fetch') }
    return r
  })
  return conto
}
const azzeramenti = () => vi.spyOn(richieste, 'resetQueries')
const codiceDi = async (db: SupabaseClient) => ((await db.rpc('crea_invito')).data as { codice: string }).codice
const pane = (nome = 'Pane') => riga({ nome, scadenza: '2027-01-05' })

test('il frigo e le persone: prima il proprietario, poi chi è arrivato, con il proprio nome riconosciuto', async () => {
  expect(await leggiFrigorifero(anna)).toEqual({ nome: 'Il mio frigo', mio: true, persone: [{ id: anna, nome: 'Anna', proprietario: true, io: true }] })
  await insieme(supabase, bruno)
  expect(await leggiFrigorifero(anna)).toMatchObject({ mio: true, persone: [{ nome: 'Anna', proprietario: true, io: true }, { id: idBruno, nome: 'Bruno', proprietario: false, io: false }] })
})
test('invito: Bruno lo guarda ed entra con i suoi prodotti', async () => {
  const invito = await creaInvito()
  expect(invito.codice).toMatch(/^[0-9a-f]{64}$/)
  expect(Date.parse(invito.scade) - Date.now()).toBeGreaterThan(86_000_000)
  await metti(bruno, [pane()])
  expect((await bruno.rpc('accetta_invito', { p_codice: invito.codice, p_porta: true })).data).toEqual({ esito: 'ok' })
  expect((await supabase.from('articolo').select('nome')).data).toEqual([{ nome: 'Pane' }])
})
test('guardare un invito: di chi è, quanti prodotti ho io e se li posso portare', async () => {
  await metti(supabase, [pane(), pane('Uova')])
  expect(await guardaInvito(await codiceDi(bruno))).toEqual({ esito: 'ok', frigorifero: 'Il mio frigo', proprietario: 'Bruno', prodotti: 2, solo: true })
  expect(await guardaInvito('0'.repeat(64))).toEqual({ esito: 'scaduto' })
  expect(await guardaInvito((await creaInvito()).codice)).toMatchObject({ esito: 'gia_membro', frigorifero: 'Il mio frigo' })
})
test.each([[true, ['Pane', 'Uova']], [false, ['Uova']]])('entrare portando i prodotti: %s', async (porta, attesi) => {
  await metti(supabase, [pane()])
  await metti(bruno, [pane('Uova')])
  const codice = await codiceDi(bruno)
  expect(await entraNelFrigo(codice, porta)).toBe('ok')
  expect((await supabase.from('articolo').select('nome').order('nome')).data).toEqual(attesi.map((nome) => ({ nome })))
  expect(await leggiFrigorifero(anna)).toMatchObject({ mio: false, persone: [{ nome: 'Bruno' }, { nome: 'Anna', io: true }] })
})
test('se la risposta si perde ma l\'ingresso è riuscito, risulta riuscito', async () => {
  const codice = await codiceDi(bruno), rete = perdi('accetta_invito')
  expect(await entraNelFrigo(codice, true)).toBe('ok')
  expect(rete.perse).toBe(1)
})
test('due risposte perse: al tocco dopo si è già dentro, e si rilegge tutto', async () => {
  const codice = await codiceDi(bruno), azzera = azzeramenti()
  perdi('accetta_invito', 2)
  await expect(entraNelFrigo(codice, true)).rejects.toThrow('Non riesco a collegarmi.')
  expect(azzera).not.toHaveBeenCalled()
  expect(await entraNelFrigo(codice, true)).toBe('gia_membro')
  expect(azzera).toHaveBeenCalledOnce()
})
test('un invito già usato da un altro', async () => {
  const codice = await codiceDi(bruno), carla = (await dispositivo(await creaAccount(persona('Carla')))).db
  await carla.rpc('accetta_invito', { p_codice: codice, p_porta: true })
  expect(await entraNelFrigo(codice, true)).toBe('scaduto')
})
test('rinominare il frigo e sé stessi: il nome cambia anche nell\'account', async () => {
  await insieme(supabase, bruno)
  await rinominaFrigorifero('Casa al mare')
  await rinominaPersona('Annina')
  expect(await leggiFrigorifero(anna)).toMatchObject({ nome: 'Casa al mare', persone: [{ nome: 'Annina' }, { nome: 'Bruno' }] })
  expect((await supabase.auth.getUser()).data.user?.user_metadata).toMatchObject({ nome: 'Annina' })
  expect((await bruno.from('profilo').select('nome').order('nome')).data).toEqual([{ nome: 'Annina' }, { nome: 'Bruno' }])
})
test('chi non è più proprietario non rinomina, non invita e non rimuove: lo dice', async () => {
  await insieme(bruno, supabase)
  for (const fai of [() => rinominaFrigorifero('Mio'), () => creaInvito(), () => rimuoviPersona(idBruno)]) await expect(fai()).rejects.toThrow('Può farlo solo il proprietario del frigo.')
})
test('un account che non c\'è più: non si parla di proprietario', async () => {
  await amministratore().auth.admin.deleteUser(anna)
  for (const fai of [() => leggiMieiDati(), () => guardaInvito('0'.repeat(64))]) await expect(fai()).rejects.toThrow('Qualcosa non ha funzionato.')
})
test('rimuovere: chi è tolto non vede più nulla; se non c\'è più lo dice', async () => {
  await insieme(supabase, bruno)
  await metti(supabase, [pane()])
  await rimuoviPersona(idBruno)
  expect((await bruno.from('articolo').select('nome')).data).toEqual([])
  expect((await leggiFrigorifero(anna)).persone).toHaveLength(1)
  for (const id of [idBruno, randomUUID()]) await expect(rimuoviPersona(id)).rejects.toThrow('Questa persona non è più nel frigo.')
})
test('rimuovere con la risposta persa: risulta riuscito', async () => {
  await insieme(supabase, bruno)
  const rete = perdi('rimuovi_membro')
  await rimuoviPersona(idBruno)
  expect(rete.perse).toBe(1)
  expect((await leggiFrigorifero(anna)).persone).toHaveLength(1)
})
test('chi è uscito dal frigo da un altro dispositivo non crede di aver rimosso qualcuno', async () => {
  await insieme(supabase, bruno)
  expect((await supabase.rpc('esci_dal_frigorifero')).data).toEqual({ esito: 'ok' })
  await expect(rimuoviPersona(idBruno)).rejects.toThrow('Questa persona non è più nel frigo.')
  expect((await bruno.from('membro').select('utente')).data).toEqual([{ utente: idBruno }])
})
test('uscire dal frigo: se ne riceve uno vuoto; da soli non si esce', async () => {
  await insieme(bruno, supabase)
  await metti(bruno, [pane()])
  expect(await esciDalFrigo()).toBe('ok')
  expect((await supabase.from('articolo').select('nome')).data).toEqual([])
  expect(await leggiFrigorifero(anna)).toMatchObject({ mio: true, persone: [{ nome: 'Anna' }] })
  const azzera = azzeramenti()
  expect(await esciDalFrigo()).toBe('solo')
  expect(azzera).toHaveBeenCalledOnce()
})
test('uscire con la risposta persa: risulta riuscito, e si rilegge tutto', async () => {
  await insieme(bruno, supabase)
  const azzera = azzeramenti(), rete = perdi('esci_dal_frigorifero')
  expect(await esciDalFrigo()).toBe('ok')
  expect(rete.perse).toBe(1)
  expect(azzera).toHaveBeenCalledOnce()
})
test('i miei dati: tutto ciò che c\'è, leggibile', async () => {
  await metti(supabase, [pane()])
  await supabase.from('spesa').insert({ id: randomUUID(), nome: 'Latte' })
  const dati = JSON.parse(await leggiMieiDati()) as Record<string, unknown>
  expect(dati).toMatchObject({ nome: 'Anna', frigorifero: { nome: 'Il mio frigo' }, articoli: [{ nome: 'Pane' }], spesa: [{ nome: 'Latte' }], categorie: [], movimenti: [] })
})
