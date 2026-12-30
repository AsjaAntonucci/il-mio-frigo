import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { leggiArticoli } from '@/dati/articoli.ts'
import { annullaEsito, registraEsito } from '@/dati/movimenti.ts'
import { richieste } from '@/dati/richieste.ts'
import { supabase } from '@/dati/supabase.ts'
import type { Articolo } from '@/dominio/articolo.ts'
import { ANTI_BOT, creaAccount, dispositivo, metti, riga } from './locale.ts'

let altro: SupabaseClient
beforeAll(async () => {
  const anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  expect((await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })).error).toBeNull()
})
beforeEach(async () => { await altro.from('articolo').delete().neq('nome', ''); richieste.clear() })
afterEach(() => { vi.unstubAllGlobals() })
const movimenti = async (articolo: string) => ((await altro.from('movimento').select('esito, quantita, articolo').eq('articolo->>id', articolo)).data ?? []).map((m) => `${String(m.esito)} ${String(m.quantita)}`)
const nelFrigo = async (quantita: number): Promise<Articolo> => {
  await metti(altro, [riga({ nome: 'Uova', scadenza: '2027-01-02', quantita })])
  const [a] = await leggiArticoli()
  if (!a) throw new Error('manca')
  richieste.setQueryData(['articoli', 'anna'], [a])
  return a
}
const memoria = () => richieste.getQueryData<Articolo[]>(['articoli', 'anna'])

test('uno di tre consumato: ne restano 2, e annullando tornano 3', async () => {
  const a = await nelFrigo(3)
  const r = await registraEsito(a, 'consumato', 1)
  expect(r.rimasti).toBe(2)
  expect(await leggiArticoli()).toMatchObject([{ id: a.id, quantita: 2 }])
  expect(await movimenti(a.id)).toEqual(['consumato 1'])
  await annullaEsito(r.movimento)
  expect(await leggiArticoli()).toMatchObject([{ id: a.id, quantita: 3 }])
  expect(await movimenti(a.id)).toEqual([])
  await annullaEsito(r.movimento) // due volte non aggiunge niente
  expect(await leggiArticoli()).toMatchObject([{ quantita: 3 }])
})
test('buttato tutto: sparisce subito, prima che il server risponda, e annullando torna uguale', async () => {
  const a = await nelFrigo(2)
  const attesa = registraEsito(a, 'buttato', 2)
  await vi.waitFor(() => { expect(memoria()).toEqual([]) }, { timeout: 200, interval: 1 })
  const { movimento, rimasti } = await attesa
  expect(rimasti).toBe(0)
  expect(await leggiArticoli()).toEqual([])
  await annullaEsito(movimento)
  expect(await leggiArticoli()).toMatchObject([{ id: a.id, nome: 'Uova', quantita: 2, scadenza: '2027-01-02' }])
})
test('senza rete torna com\'era e lancia un errore', async () => {
  const a = await nelFrigo(2)
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(registraEsito(a, 'consumato', 2)).rejects.toMatchObject({ tipo: 'rete' })
  expect(memoria()).toEqual([a])
})
test('risposta persa: si ritenta con lo stesso numero, e conta una volta sola', async () => {
  const a = await nelFrigo(3), vera = fetch
  let volte = 0
  vi.stubGlobal('fetch', async (...x: Parameters<typeof fetch>) => { const r = await vera(...x); if (volte++ === 0) throw new TypeError('Failed to fetch'); return r })
  expect((await registraEsito(a, 'consumato', 1)).rimasti).toBe(2)
  expect(volte).toBe(2)
  vi.unstubAllGlobals()
  expect(await movimenti(a.id)).toEqual(['consumato 1'])
})
test('un altro l\'ha già tolto: si dice, e non si conta', async () => {
  const a = await nelFrigo(1)
  await altro.from('articolo').delete().eq('id', a.id)
  await expect(registraEsito(a, 'consumato', 1)).rejects.toMatchObject({ tipo: 'sparito' })
  expect(memoria()).toEqual([])
  expect(await movimenti(a.id)).toEqual([])
})
test('annullare un movimento che non esiste non fa niente', async () => { await annullaEsito(randomUUID()) })
